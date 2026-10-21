# Idea Validator — OpenAI + Supabase + Vercel

## Files
- `index.html` — bilingual English/Arabic frontend. Authentication is email/password only; there is no Google login or Claude integration.
- `api/analyze.js` — Vercel serverless endpoint that verifies the Supabase user token and calls OpenAI.
- `package.json` — marks the project as an ES module.

## Vercel environment variables
Set these under Project → Settings → Environment Variables:

- `OPENAI_API_KEY` — your OpenAI API key (keep it server-side; never put it in `index.html`)
- `SUPABASE_URL` — `https://ixamlnbwiloljjausfhi.supabase.co` for the project used in the supplied frontend
- `SUPABASE_ANON_KEY` — your Supabase legacy anon key, OR set `SUPABASE_PUBLISHABLE_KEY` to your publishable key if your project uses the new key format
- `OPENAI_MODEL` — optional; defaults to `gpt-4o-mini`

The browser's Supabase publishable/anon key is intended to be public. Never place the OpenAI secret key in frontend code.

## Deploy
1. Upload/commit `index.html`, `api/analyze.js`, and `package.json` to the root of the same Vercel project.
2. Set the environment variables above.
3. Redeploy after setting or changing environment variables.
4. In Supabase Authentication settings, ensure Email provider is enabled and configure allowed redirect URLs for your deployed domain.
5. Sign in, describe an idea, and validate. If an error appears, it should now be more specific.

## Notes
- This frontend expects the endpoint at `/api/analyze`.
- API use requires an OpenAI API account with available quota/billing. ChatGPT subscription does not automatically cover API usage.
- This endpoint verifies Supabase access tokens before using OpenAI credits, but it does not implement per-user rate limits. Add rate limiting before public launch.
- If you already have a `vercel.json` with rewrites or routing rules, review it to ensure `/api/analyze` is not rewritten to the static page.
