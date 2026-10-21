// Vercel serverless function: /api/analyze
// Required environment variables:
// OPENAI_API_KEY
// SUPABASE_URL
// SUPABASE_ANON_KEY (or SUPABASE_PUBLISHABLE_KEY)
// Optional: OPENAI_MODEL (defaults to gpt-4o-mini)

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed" });
  }

  const openaiKey = process.env.OPENAI_API_KEY;
  const supabaseUrl = process.env.SUPABASE_URL;
  const supabaseKey =
    process.env.SUPABASE_ANON_KEY ||
    process.env.SUPABASE_PUBLISHABLE_KEY;

  if (!openaiKey) {
    return res.status(500).json({
      error: "Server setup error: OPENAI_API_KEY is not configured in Vercel."
    });
  }
  if (!supabaseUrl || !supabaseKey) {
    return res.status(500).json({
      error: "Server setup error: SUPABASE_URL and SUPABASE_ANON_KEY are required."
    });
  }

  // Verify the caller's Supabase access token before using OpenAI credits.
  const authHeader = req.headers.authorization || "";
  const token = authHeader.startsWith("Bearer ")
    ? authHeader.slice(7)
    : "";

  if (!token) {
    return res.status(401).json({ error: "Please log in to use Idea Validator." });
  }

  try {
    const authResponse = await fetch(
      `${supabaseUrl.replace(/\/+$/, "")}/auth/v1/user`,
      {
        method: "GET",
        headers: {
          apikey: supabaseKey,
          Authorization: `Bearer ${token}`
        }
      }
    );

    if (!authResponse.ok) {
      return res.status(401).json({
        error: "Your login session is invalid or expired. Please log in again."
      });
    }

    const user = await authResponse.json();
    if (!user || !user.id) {
      return res.status(401).json({ error: "Unable to verify your login session." });
    }

    const body = req.body || {};
    const isJson = body.json === true;
    let messages;

    if (isJson && typeof body.prompt === "string" && body.prompt.trim()) {
      messages = [
        {
          role: "system",
          content: "You are an honest, practical startup analyst. Follow the user's requested output format. Do not invent market research or claim you verified competitors in real time."
        },
        { role: "user", content: body.prompt.slice(0, 18000) }
      ];
    } else if (Array.isArray(body.messages)) {
      messages = body.messages
        .filter(m =>
          m &&
          ["user", "assistant"].includes(m.role) &&
          typeof m.content === "string"
        )
        .slice(-20)
        .map(m => ({
          role: m.role,
          content: m.content.slice(0, 12000)
        }));

      if (!messages.length || !messages.some(m => m.role === "user")) {
        return res.status(400).json({ error: "No valid chat messages were provided." });
      }
      // A system prompt is defined server-side; client-supplied messages are not allowed
      // to claim system/developer roles.
      messages.unshift({
        role: "system",
        content: "You are a candid, supportive startup advisor. Give concise, practical, honest answers. Do not claim to have performed live market research unless tools actually provided it. Respond in the language used by the founder."
      });
    } else {
      return res.status(400).json({
        error: "Invalid request. Provide an analysis prompt or chat messages."
      });
    }

    const openaiResponse = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${openaiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: process.env.OPENAI_MODEL || "gpt-4o-mini",
        messages,
        max_completion_tokens: isJson ? 1800 : 900,
        ...(isJson ? { response_format: { type: "json_object" } } : {})
      })
    });

    const result = await openaiResponse.json().catch(() => ({}));

    if (!openaiResponse.ok) {
      const status = openaiResponse.status;
      const code = result?.error?.code;
      let safeMessage = "OpenAI request failed. Check the Vercel function logs.";
      if (status === 401) safeMessage = "OpenAI rejected the API key. Check OPENAI_API_KEY in Vercel.";
      else if (status === 429 && (code === "insufficient_quota" || /quota|billing/i.test(result?.error?.message || ""))) {
        safeMessage = "OpenAI API quota or billing limit reached. Check your API billing and usage.";
      } else if (status === 429) safeMessage = "OpenAI rate limit reached. Wait briefly and try again.";
      else if (status === 400) safeMessage = "OpenAI rejected the request. Check the model and request settings.";
      console.error("OpenAI API error", {
        status,
        code,
        message: result?.error?.message || "No error message",
        userId: user.id
      });
      return res.status(502).json({ error: safeMessage });
    }

    const text = result?.choices?.[0]?.message?.content;
    if (typeof text !== "string" || !text.trim()) {
      console.error("OpenAI returned no text", { userId: user.id });
      return res.status(502).json({ error: "OpenAI returned an empty response. Please try again." });
    }

    res.setHeader("Cache-Control", "no-store");
    return res.status(200).json({ text });
  } catch (error) {
    console.error("Analyze endpoint error:", error?.message || error);
    return res.status(500).json({
      error: "The server could not complete the request. Check Vercel function logs."
    });
  }
}
