// Vercel serverless function: checks the Supabase login, then calls Gemini (OpenAI-compatible endpoint).
// Reads these Vercel settings: GEMINI_API_KEY (or AI_API_KEY), SUPABASE_URL, SUPABASE_KEY (or SUPABASE_ANON_KEY).
// Optional: AI_MODEL (default gemini-flash-latest), AI_BASE_URL (default Google's Gemini address).
module.exports = async (req, res) => {
  const env = k => String(process.env[k] || '').trim();
  const cfg = {
    base: env('AI_BASE_URL') || 'https://generativelanguage.googleapis.com/v1beta/openai',
    key: env('AI_API_KEY') || env('GEMINI_API_KEY'),
    model: cfg.model || 'gemini-flash-latest',
    sbUrl: env('SUPABASE_URL'),
    sbKey: env('SUPABASE_KEY') || env('SUPABASE_ANON_KEY'),
  };
  const need = { 'GEMINI_API_KEY (or AI_API_KEY)': !!cfg.key, SUPABASE_URL: !!cfg.sbUrl, 'SUPABASE_KEY (or SUPABASE_ANON_KEY)': !!cfg.sbKey };
  if (req.method === 'GET') {
    // Open /api/analyze in a browser to check the deployment (shows only whether each setting exists).
    return res.json({ version: 4, model: cfg.model, settings_present: need });
  }
  if (req.method !== 'POST') return res.status(405).end();
  const missing = Object.keys(need).filter(k => !need[k]);
  if (missing.length) return res.status(500).json({ error: 'Missing Vercel setting(s): ' + missing.join(', ') + '. Add them and redeploy.' });
  let stage = 'start';
  try {
    stage = 'login check';
    const token = String(req.headers.authorization || '').replace('Bearer ', '');
    const who = await fetch(cfg.sbUrl.replace(/\/$/, '') + '/auth/v1/user', {
      headers: { Authorization: 'Bearer ' + token, apikey: cfg.sbKey },
    });
    if (!who.ok) return res.status(401).json({ error: 'unauthorized (Supabase rejected the login, status ' + who.status + ')' });
    stage = 'reading request';
    let b = req.body || {};
    if (typeof b === 'string') b = JSON.parse(b);
    const messages = (Array.isArray(b.messages) ? b.messages : [{ role: 'user', content: b.prompt || '' }])
      .slice(-20)
      .map(m => ({ role: m.role, content: String(m.content || '').slice(0, 8000) }));
    stage = 'calling the AI provider';
    const r = await fetch(cfg.base.replace(/\/$/, '') + '/chat/completions', {
      method: 'POST',
      headers: { 'content-type': 'application/json', Authorization: 'Bearer ' + cfg.key },
      body: JSON.stringify({ model: cfg.model, max_tokens: 4000, messages }),
    });
    const j = await r.json().catch(() => ({}));
    if (!r.ok) return res.status(502).json({ error: 'AI provider error ' + r.status + ': ' + JSON.stringify(j).slice(0, 300) });
    const c = j.choices && j.choices[0] && j.choices[0].message;
    res.json({ text: (c && c.content) || '' });
  } catch (e) {
    const where = String((e && e.stack) || '').split('\n')[1] || '';
    res.status(500).json({ error: 'Failed while ' + stage + ': ' + String((e && e.message) || e) + ' ' + where.trim() });
  }
};
