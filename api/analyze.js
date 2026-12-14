// Everything backend in one file: analysis engine + endpoint.
// idea-analyzer.js — multi-stage idea analysis engine (ES module, Node 18+ / Vercel)
// Pipeline: extract -> 6 specialist analysts (parallel) -> assumptions & experiments
//           -> deterministic scoring -> verdict -> synthesis (EN + AR)
// The LLM gives evidence-based sub-scores; the math + verdict rules are plain code,
// so results are consistent and explainable (no "vibes" verdicts).

const MODEL = "openrouter/free";

// ---------- 1. LLM helper (returns parsed JSON) ----------
async function llmJSON(system, user, maxTokens = 1500) {
  if (!process.env.OPENROUTER_API_KEY) throw new Error("OPENROUTER_API_KEY is not configured");
  const res = await fetch("https://openrouter.ai/api/v1/chat/completions", {
    method: "POST",
    headers: {
      "content-type": "application/json",
      authorization: `Bearer ${process.env.OPENROUTER_API_KEY}`,
    },
    body: JSON.stringify({
      model: MODEL,
      max_tokens: maxTokens,
      temperature: 0.2,
      messages: [
        { role: "system", content: system + "\nReturn ONLY valid JSON. No prose, no markdown fences. Ensure the response is a single valid JSON object." },
        { role: "user", content: user },
      ],
    }),
  });
  if (!res.ok) throw new Error(`OpenRouter error ${res.status}: ${await res.text()}`);
  const data = await res.json();
  const output = data.choices?.[0]?.message?.content;
  if (!output) throw new Error("OpenRouter returned an empty response");
  return JSON.parse(output.replace(/```json|```/g, "").trim());
}

// ---------- 2. Scoring model ----------
// Weights sum to 1. Tune these for your product.
const DIMENSIONS = {
  problem:     { weight: 0.20, label: "Problem severity & clarity" },
  market:      { weight: 0.15, label: "Market size & timing" },
  competition: { weight: 0.15, label: "Competitive position" },
  feasibility: { weight: 0.15, label: "Build & operational feasibility" },
  monetization:{ weight: 0.20, label: "Willingness to pay & unit economics" },
  regional:    { weight: 0.15, label: "Regional fit (regulation, payments, culture)" },
};

// Each analyst gets a focused brief so answers are deep, not generic.
const ANALYSTS = {
  problem: "Judge whether the problem is real, frequent and painful. Who exactly has it? What do they do today instead? Is it a painkiller or a vitamin?",
  market: "Estimate market size bottom-up (customers x price), growth, and timing. State numbers as ranges with your assumptions. Flag if the market is too small or too crowded.",
  competition: "List direct and indirect competitors and substitutes (including 'do nothing' and spreadsheets). Identify the defensible edge, if any, and how easily it is copied.",
  feasibility: "Assess technical difficulty, team/skills needed, time to MVP, key dependencies, and operational complexity. Name the hardest unsolved piece.",
  monetization: "Assess who pays, what they pay, why they'd pay, pricing model, CAC/LTV plausibility, and payment friction. Separate 'would use' from 'would pay'.",
  regional: "Assess fit for the target region (default: Arab/GCC/MENA markets): licensing and regulation, data/privacy rules, preferred payment methods (cards vs cash on delivery, Apple Pay, mada, STC Pay, Tabby/Tamara), language/culture, trust signals, and country differences (UAE, KSA, Egypt etc.).",
};

const clamp = (n, lo = 0, hi = 10) => Math.max(lo, Math.min(hi, Number(n) || 0));

// ---------- 3. Pipeline stages ----------
async function extractIdea(raw) {
  return llmJSON(
    "You turn messy founder input (text, voice transcript, or document excerpt) into a structured idea brief. Never invent facts; use null when unknown.",
    `Input:\n"""${raw}"""\n\nJSON shape: {"name":string,"one_liner":string,"target_customer":string|null,"problem":string,"solution":string,"business_model":string|null,"region":string|null,"stage":"idea|prototype|launched","known_gaps":[string]}`
  );
}

async function runAnalyst(key, brief) {
  const out = await llmJSON(
    `You are a skeptical, evidence-first ${key} analyst for startups. ${ANALYSTS[key]}
Scoring: 0-10 where 5 = average idea. Be calibrated, not flattering. Penalize missing evidence.
Confidence (0-1) reflects how much real evidence exists, not how good the idea is.`,
    `Idea brief:\n${JSON.stringify(brief)}\n\nJSON shape: {"score":number,"confidence":number,"strengths":[string],"weaknesses":[string],"evidence_needed":[string],"summary":string}`,
    1200
  );
  return { key, ...out, score: clamp(out.score), confidence: clamp(out.confidence, 0, 1) };
}

async function extractAssumptions(brief, analyses) {
  return llmJSON(
    `You find the beliefs an idea depends on and design cheap experiments to test them. Rank by risk = (impact if wrong) x (uncertainty). Prefer experiments doable in under 2 weeks and under $200 (landing page + waitlist, fake-door test, 10 customer interviews, pre-sale, concierge MVP).`,
    `Brief: ${JSON.stringify(brief)}\nWeaknesses found: ${JSON.stringify(analyses.map((a) => ({ k: a.key, w: a.weaknesses, e: a.evidence_needed })))}\n\nJSON shape: {"assumptions":[{"statement":string,"confidence":number,"impact":"high|medium|low","experiment":string,"success_metric":string,"timebox_days":number}]} (max 6, riskiest first)`,
    1500
  );
}

// ---------- 4. Deterministic scoring & verdict ----------
function scoreIdea(analyses) {
  let weighted = 0, confSum = 0;
  const breakdown = analyses.map((a) => {
    const w = DIMENSIONS[a.key].weight;
    weighted += a.score * w;
    confSum += a.confidence * w;
    return { dimension: a.key, label: DIMENSIONS[a.key].label, score: a.score, confidence: a.confidence, weight: w };
  });

  // Overall score 0-100; "weakest link" penalty: one dead dimension can sink an idea.
  const minScore = Math.min(...analyses.map((a) => a.score));
  const penalty = minScore < 3 ? (3 - minScore) * 3 : 0;
  const overall = Math.round(clamp(weighted * 10 - penalty, 0, 100));
  const confidence = Number(confSum.toFixed(2)); // 0-1

  // Verdict rules: score AND evidence quality both matter.
  let verdict;
  if (overall >= 70 && confidence >= 0.55) verdict = "STRONG — build an MVP and start selling";
  else if (overall >= 70) verdict = "PROMISING BUT UNPROVEN — run the experiments before building";
  else if (overall >= 50) verdict = "NEEDS WORK — fix the weakest dimensions, then re-test";
  else if (overall >= 35) verdict = "RISKY — pivot or narrow the idea";
  else verdict = "NOT VIABLE AS DESCRIBED — rethink the problem or customer";

  const weakest = [...breakdown].sort((a, b) => a.score - b.score).slice(0, 2).map((b) => b.label);
  return { overall, confidence, verdict, breakdown, weakest, penaltyApplied: penalty };
}

async function synthesize(brief, analyses, scoring, assumptions) {
  return llmJSON(
    `You write the final founder-facing report. Be honest, specific and constructive. Lead with the verdict, then the 3 things that matter most. Write natural Modern Standard Arabic for the Arabic version (not literal translation).`,
    `Brief: ${JSON.stringify(brief)}\nScoring: ${JSON.stringify(scoring)}\nAnalyses: ${JSON.stringify(analyses.map((a) => ({ k: a.key, s: a.score, sum: a.summary, st: a.strengths, w: a.weaknesses })))}\nTop assumptions: ${JSON.stringify(assumptions.assumptions?.slice(0, 3))}\n\nJSON shape: {"headline":{"en":string,"ar":string},"executive_summary":{"en":string,"ar":string},"top_strengths":{"en":[string],"ar":[string]},"top_risks":{"en":[string],"ar":[string]},"next_steps":{"en":[string],"ar":[string]},"pivot_ideas":{"en":[string],"ar":[string]}}`,
    2500
  );
}

// ---------- 5. Public API ----------
/**
 * analyzeIdea(rawInput, { previous }) -> full report object
 * `previous` (optional) = last report: enables the validate -> experiment -> update loop.
 * Pass `evidence` (array of {assumption, result}) to re-score after experiments.
 */
async function analyzeIdea(rawInput, { previous = null, evidence = [] } = {}) {
  const input = evidence.length
    ? `${rawInput}\n\nNEW EVIDENCE FROM EXPERIMENTS:\n${JSON.stringify(evidence)}\nPrevious overall score: ${previous?.scoring?.overall ?? "n/a"}`
    : rawInput;

  const brief = await extractIdea(input);
  const analyses = await Promise.all(Object.keys(ANALYSTS).map((k) => runAnalyst(k, brief)));
  const assumptions = await extractAssumptions(brief, analyses);
  const scoring = scoreIdea(analyses);
  const report = await synthesize(brief, analyses, scoring, assumptions);

  return {
    brief, analyses, scoring, assumptions: assumptions.assumptions || [], report,
    delta: previous ? scoring.overall - previous.scoring.overall : null,
    createdAt: new Date().toISOString(),
  };
}


// ---------- Endpoint ----------
const requestWindows = new Map();
function allowRequest(req) {
  const ip = (req.headers["x-forwarded-for"] || "unknown").split(",")[0].trim();
  const now = Date.now();
  const entry = requestWindows.get(ip) || { start: now, count: 0 };
  if (now - entry.start > 10 * 60 * 1000) {
    entry.start = now;
    entry.count = 0;
  }
  entry.count += 1;
  requestWindows.set(ip, entry);
  return entry.count <= 8;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!process.env.OPENROUTER_API_KEY) return res.status(503).json({ error: "AI service is not configured yet. Add OPENROUTER_API_KEY in Vercel." });
  if (!allowRequest(req)) return res.status(429).json({ error: "Too many requests. Please wait a few minutes and try again." });

  const { idea, previousId, evidence } = req.body || {};
  if (typeof idea !== "string" || idea.trim().length < 20) return res.status(400).json({ error: "Describe your idea in at least 20 characters." });
  if (idea.length > 8000) return res.status(400).json({ error: "Idea text too long (max 8000 characters)." });

  try {
    const result = await analyzeIdea(idea.trim(), { previous: null, evidence: Array.isArray(evidence) ? evidence : [] });
    return res.status(200).json({ ...result, previousId: previousId || null });
  } catch (error) {
    console.error("ValidateX analysis error:", error);
    return res.status(500).json({ error: "Analysis failed. Check the OpenRouter configuration and try again." });
  }
}
