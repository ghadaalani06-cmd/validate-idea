
export default async function handler(req, res) {
  if (req.method !== "POST") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const apiKey = process.env.OPENAI_API_KEY;

  if (!apiKey) {
    return res.status(500).json({
      error: "OPENAI_API_KEY is missing from server environment variables."
    });
  }

  try {
    const { json, prompt, messages } = req.body || {};

    let conversation;

    if (json && typeof prompt === "string") {
      conversation = [
        {
          role: "system",
          content: "You are an expert startup analyst. Return valid JSON only."
        },
        { role: "user", content: prompt }
      ];
    } else if (Array.isArray(messages)) {
      conversation = messages
        .filter(m =>
          ["user", "assistant"].includes(m.role) &&
          typeof m.content === "string"
        )
        .slice(-20);
    } else {
      return res.status(400).json({ error: "Invalid request" });
    }

    const response = await fetch(
      "https://api.openai.com/v1/chat/completions",
      {
        method: "POST",
        headers: {
          "Authorization": `Bearer ${apiKey}`,
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          model: process.env.OPENAI_MODEL || "gpt-4o-mini",
          messages: conversation,
          max_completion_tokens: 1800,
          ...(json ? { response_format: { type: "json_object" } } : {})
        })
      }
    );

    const result = await response.json();

    if (!response.ok) {
      console.error("OpenAI API error:", result.error?.message);
      return res.status(502).json({
        error: "OpenAI request failed. Check your API key, model access and billing."
      });
    }

    const text = result.choices?.[0]?.message?.content;

    if (!text) {
      return res.status(502).json({ error: "OpenAI returned an empty response." });
    }

    return res.status(200).json({ text });
  } catch (error) {
    console.error("Analysis error:", error.message);
    return res.status(500).json({ error: "Unable to analyze the request." });
  }
}
