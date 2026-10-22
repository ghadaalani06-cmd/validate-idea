// The Supabase URL and anon key are PUBLIC by design (data is protected by row-level security).
// They are read from Vercel environment variables, so no keys live in the code.
module.exports = (req, res) => {
  res.setHeader('Cache-Control', 'public, max-age=300');
  res.status(200).json({ url: process.env.SUPABASE_URL || '', key: process.env.SUPABASE_ANON_KEY || '' });
};
