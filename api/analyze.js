// Evidence-first analysis. Requires a signed-in Supabase user.
// Env: SUPABASE_URL, SUPABASE_ANON_KEY, AI_BASE_URL, AI_API_KEY, AI_MODEL, optional SEARCH_API_KEY (Tavily)
const MAX = 4000;
const clip = (s, n = MAX) => String(s || '').slice(0, n);

async function getUser(token) {
  const r = await fetch(process.env.SUPABASE_URL + '/auth/v1/user', {
    headers: { apikey: process.env.SUPABASE_ANON_KEY, Authorization: 'Bearer ' + token },
  });
  return r.ok ? r.json() : null;
}

// Optional real web search. Returns [] if no key or on any error. Only real results are ever used as sources.
async function webSearch(q) {
  if (!process.env.SEARCH_API_KEY) return [];
  try {
    const r = await fetch('https://api.tavily.com/search', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.SEARCH_API_KEY },
      body: JSON.stringify({ query: q, max_results: 5 }),
    });
    if (!r.ok) return [];
    const d = await r.json();
    return (d.results || []).map((x) => ({ url: x.url, title: x.title, snippet: clip(x.content, 400), origin: 'web search' }));
  } catch (e) { return []; }
}

const SYS = `You are a skeptical, evidence-first idea validation analyst. Rules:
- Cite ONLY source ids that appear in the SOURCES list. Never invent sources, URLs, statistics or quotes.
- A claim may be "supported", "contradicted" or "mixed" only if you cite at least one source id; otherwise it is "unresolved".
- Search snippets are weak evidence. Stated interest is not demand. Only a customer experiment can validate demand.
- Never say the idea will succeed or fail. Say what is known, what is assumed, and what to test next.
Return ONLY valid JSON.`;

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'POST only' });
  for (const k of ['SUPABASE_URL', 'SUPABASE_ANON_KEY', 'AI_BASE_URL', 'AI_API_KEY', 'AI_MODEL'])
    if (!process.env[k]) return res.status(500).json({ error: 'Server is missing environment variable ' + k });
  const token = (req.headers.authorization || '').replace(/^Bearer /, '');
  const user = token && (await getUser(token));
  if (!user) return res.status(401).json({ error: 'Please sign in.' });

  const b = req.body || {};
  const idea = clip(b.idea);
  if (!idea.trim()) return res.status(400).json({ error: 'Describe your idea first.' });

  const found = await webSearch(clip(idea, 120) + ' ' + clip(b.region, 60) + ' competitors alternatives demand');
  const mine = clip(b.evidence, 3000).split(/\n\s*\n/).filter((t) => t.trim()).slice(0, 8)
    .map((t) => ({ url: '', title: 'Founder-provided note', snippet: t.trim().slice(0, 500), origin: 'founder' }));
  const sources = [...mine, ...found].map((s, i) => ({ id: 'S' + (i + 1), ...s }));

  const prompt = `IDEA:\n${idea}\n\nWHO IT'S FOR: ${clip(b.customer, 300) || 'not given'}\nREGION: ${clip(b.region, 100) || 'not given'}\nPRICE/BUDGET: ${clip(b.budget, 200) || 'not given'}\n\nSOURCES (the only citable evidence):\n${sources.length ? JSON.stringify(sources.map(({ id, title, url, snippet, origin }) => ({ id, title, url, snippet, origin }))) : 'none provided'}\n\nReturn JSON: {"verdict":"Unresolved|Weak signal|Mixed|Provisionally supported","summary":"2-3 sentences","confidence":{"source_quality":0-3,"relevance":0-3,"independence":0-3,"direct_behavior":0-3},"claims":[{"claim":"falsifiable statement","type":"demand|problem|pricing|competition|feasibility","status":"supported|contradicted|mixed|unresolved","source_ids":["S1"],"reasoning":"why","would_change_if":"what evidence would change this"}],"risks":[string],"assumptions":[string],"experiment":{"hypothesis":string,"method":"cheap customer experiment","sample":string,"metric":string,"pass_threshold":"set in advance","budget":string},"next_steps":[string]}\nUse 4-6 claims. direct_behavior must be 0 unless a source shows measured purchases or an experiment.`;

  try {
    const r = await fetch(process.env.AI_BASE_URL.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + process.env.AI_API_KEY },
      body: JSON.stringify({ model: process.env.AI_MODEL, temperature: 0.2, messages: [{ role: 'system', content: SYS }, { role: 'user', content: prompt }] }),
    });
    if (!r.ok) return res.status(502).json({ error: 'AI provider error (' + r.status + ')' });
    const text = ((await r.json()).choices || [{}])[0].message?.content || '';
    const a = text.indexOf('{'), z = text.lastIndexOf('}');
    const out = JSON.parse(text.slice(a, z + 1));
    const ids = new Set(sources.map((s) => s.id));
    (out.claims || []).forEach((c) => {
      c.source_ids = (c.source_ids || []).filter((id) => ids.has(id));
      if (c.status !== 'unresolved' && !c.source_ids.length) c.status = 'unresolved'; // enforce no source, no claim
    });
    res.status(200).json({ result: out, sources });
  } catch (e) {
    res.status(502).json({ error: 'The analysis could not be completed. Try again.' });
  }
};
