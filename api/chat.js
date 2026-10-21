
import {
  askGemini,
  readBody,
  safeError,
  sendJson
} from "./_shared.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, {
      error: "Use POST to chat."
    });
  }

  try {
    const body = await readBody(req);

    const message = String(body.message || "").trim();
    const idea = String(body.idea || "").slice(0, 6000);
    const language =
      body.language === "ar" ? "Arabic" : "English";

    if (!message) {
      return sendJson(res, 400, {
        error: "Enter a message."
      });
    }

    if (message.length > 3000) {
      return sendJson(res, 400, {
        error: "Message is too long."
      });
    }

    const history = Array.isArray(body.history)
      ? body.history.slice(-8).map(item => ({
          role: item.role === "assistant"
            ? "assistant"
            : "user",
          text: String(item.text || "").slice(0, 2000)
        }))
      : [];

    const system = `
You are the Idea Validator startup advisor.

Respond entirely in ${language}.
Be practical, direct, encouraging and evidence-minded.

Help with customer discovery, competitor research plans,
pricing experiments, business models, positioning,
landing pages and early customer acquisition.

Never claim you verified facts without evidence.
Clearly distinguish assumptions from known facts.
Prefer low-cost tests before building a product.
Keep answers under approximately 350 words.
`;

    const conversation = history.map(item =>
      `${item.role}: ${item.text}`
    ).join("\n");

    const prompt = `
Startup idea:
${idea || "Not supplied"}

Existing assessment:
${JSON.stringify(body.analysis || {})}

Recent conversation:
${conversation || "No previous messages"}

New founder question:
${message}

Answer the new question directly.
`;

    const reply = await askGemini({
      system,
      prompt
    });

    return sendJson(res, 200, { reply });

  } catch (error) {
    return safeError(res, error);
  }
}
