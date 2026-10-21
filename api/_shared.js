
export function sendJson(res, status, data) {
  res.status(status);
  res.setHeader("Content-Type", "application/json; charset=utf-8");
  res.setHeader("Cache-Control", "no-store");
  return res.end(JSON.stringify(data));
}

export async function readBody(req) {
  if (req.body && typeof req.body === "object") {
    return req.body;
  }

  let raw = "";
  for await (const chunk of req) {
    raw += chunk;
    if (raw.length > 1000000) {
      throw new Error("Request too large");
    }
  }

  try {
    return JSON.parse(raw || "{}");
  } catch {
    throw new Error("Invalid JSON body");
  }
}

export async function askGemini({ system, prompt, json = false }) {
  const key = process.env.GEMINI_API_KEY;

  if (!key) {
    const err = new Error(
      "GEMINI_API_KEY is missing from Vercel environment variables."
    );
    err.status = 503;
    throw err;
  }

  const model =
    process.env.GEMINI_MODEL || "gemini-2.5-flash";

  const url =
    `https://generativelanguage.googleapis.com/v1beta/models/` +
    `${encodeURIComponent(model)}:generateContent`;

  const response = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": key
    },
    body: JSON.stringify({
      systemInstruction: {
        parts: [{ text: system }]
      },
      contents: [{
        role: "user",
        parts: [{ text: prompt }]
      }],
      generationConfig: {
        temperature: 0.35,
        maxOutputTokens: 3000,
        ...(json ? {
          responseMimeType: "application/json"
        } : {})
      }
    })
  });

  const data = await response.json().catch(() => ({}));

  if (!response.ok) {
    const err = new Error(
      data?.error?.message || "Gemini API request failed."
    );
    err.status = response.status === 429 ? 429 : 502;
    throw err;
  }

  const text = data?.candidates?.[0]?.content?.parts
    ?.map(part => part.text || "")
    .join("")
    .trim();

  if (!text) {
    throw new Error("Gemini returned an empty response.");
  }

  return text;
}

export function safeError(res, error) {
  console.error("API error:", error.message);

  return sendJson(res, error.status || 500, {
    error: error.message || "Unexpected server error"
  });
}
