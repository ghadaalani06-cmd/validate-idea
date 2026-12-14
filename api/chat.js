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
  return entry.count <= 20;
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).json({ error: "POST only" });
  if (!process.env.GROQ_API_KEY) {
    return res.status(503).json({ error: "AI service is not configured yet. Add GROQ_API_KEY in Vercel." });
  }
  if (!allowRequest(req)) {
    return res.status(429).json({ error: "Too many messages. Please wait a few minutes and try again." });
  }

  const { message, history = [], context = "", language = "en" } = req.body || {};
  if (typeof message !== "string" || !message.trim()) {
    return res.status(400).json({ error: "Please enter a message." });
  }
  if (message.length > 2000 || typeof context !== "string" || context.length > 7000) {
    return res.status(400).json({ error: "Message or business context is too long." });
  }

  const safeHistory = Array.isArray(history)
    ? history.slice(-12).filter((item) =>
        item &&
        ["user", "assistant"].includes(item.role) &&
        typeof item.content === "string"
      ).map((item) => ({ role: item.role, content: item.content.slice(0, 3000) }))
    : [];

  const languageInstruction = language === "ar"
    ? "Always answer in clear Modern Standard Arabic."
    : "Always answer in English.";

  const system = `You are ValidateX, an evidence-first business idea validation assistant.
${languageInstruction}
Help with business idea validation, market and customer research, competitor analysis, business models, pricing, startup costs, marketing, risk analysis, interviews and MVP planning.
Use the founder's context below when relevant:
${context}
Be practical, honest and specific. Never invent statistics, citations, sources or market facts. Clearly label assumptions and explain what evidence would verify them. Do not present a score as a probability of success.`;

  try {
    const response = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${process.env.GROQ_API_KEY}`,
      },
      body: JSON.stringify({
        model: process.env.GROQ_CHAT_MODEL || process.env.GROQ_MODEL || "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: system },
          ...safeHistory,
          { role: "user", content: message.trim() },
        ],
        temperature: 0.5,
        max_tokens: 1200,
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      console.error("Groq chat error:", response.status, detail);
      return res.status(502).json({ error: "The AI service could not complete your request. Please try again." });
    }

    const data = await response.json();
    const answer = data.choices?.[0]?.message?.content;
    if (!answer) return res.status(502).json({ error: "The AI service returned an empty answer." });
    return res.status(200).json({ answer });
  } catch (error) {
    console.error("ValidateX chat error:", error);
    return res.status(500).json({ error: "Something went wrong. Please try again." });
  }
}
