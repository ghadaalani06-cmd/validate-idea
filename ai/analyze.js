// Vercel serverless function: checks the Supabase login, then calls Claude with a secret key.
module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).end();
  const missing = ['ANTHROPIC_API_KEY', 'SUPABASE_URL', 'SUPABASE_KEY'].filter(k => !process.env[k]);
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
  const r = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      'x-api-key': process.env.ANTHROPIC_API_KEY,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({ model: process.env.CLAUDE_MODEL || 'claude-sonnet-4-6', max_tokens: 4000, messages }),
  });
  const j = await r.json();
  if (!r.ok) return res.status(502).json({ error: j });
  res.json({ text: (j.content || []).map(c => c.text || '').join('') });
  } catch (e) {
    res.status(500).json({ error: String(e && e.message || e) });
  }
};
