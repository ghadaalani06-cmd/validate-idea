// Vercel serverless function: checks the Supabase login, then calls an OpenAI-compatible AI provider.
// Needs these Vercel environment variables: AI_BASE_URL, AI_API_KEY, AI_MODEL, SUPABASE_URL, SUPABASE_KEY
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const missing = ['AI_BASE_URL', 'AI_API_KEY', 'AI_MODEL', 'SUPABASE_URL', 'SUPABASE_KEY'].filter(k => !process.env[k]);
  if (missing.length) return res.status(500).json({ error: 'Missing Vercel environment variable(s): ' + missing.join(', ') + '. Add them and redeploy.' });
  try {
    const token = (req.headers.authorization || '').replace('Bearer ', '');
    const who = await fetch(process.env.SUPABASE_URL + '/auth/v1/user', {
      headers: { Authorization: 'Bearer ' + token, apikey: process.env.SUPABASE_KEY },
    });
    if (!who.ok) return res.status(401).json({ error: 'unauthorized' });
    const b = req.body || {};
    const messages = (b.messages || [{ role: 'user', content: b.prompt || '' }])
      .slice(-20)
      .map(m => ({ role: m.role, content: String(m.content).slice(0, 8000) }));
    const r = await fetch(process.env.AI_BASE_URL.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + process.env.AI_API_KEY },
      body: JSON.stringify({ model: process.env.AI_MODEL, max_tokens: 4000, messages }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ error: j });
    res.json({ text: (j.choices && j.choices[0] && j.choices[0].message && j.choices[0].message.content) || '' });
  } catch (e) {
    res.status(500).json({ error: String(e && e.message || e) });
  }
};
