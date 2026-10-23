# Idea Validator Agent (Vercel + Supabase)

Bilingual (EN/AR) AI agent: landing -> login -> idea validator with voice/file input, scored report, experiments, and per-user history.

## Deploy
1. **Supabase**: create a project, run `supabase.sql` in the SQL editor. Auth > Providers: keep Email on.
2. **Push to GitHub**, then import the repo in Vercel (no build command needed).
3. Paste your Supabase URL + anon key at the top of the script in `public/index.html`. In **Vercel > Settings > Environment Variables** add `ANTHROPIC_API_KEY`, `SUPABASE_URL`, `SUPABASE_ANON_KEY`.
4. Redeploy. Supabase > Auth > URL Configuration: add your Vercel URL as Site URL.

## Local
`npm i -g vercel && npm i && vercel dev` (copy `.env.example` to `.env`).

## Notes
- The Anthropic key lives only in the serverless function, never the browser.
- A full analysis makes ~9 model calls and takes 20-40s; `vercel.json` allows 60s.
- Experiment loop: POST `/api/analyze` with `previousId` and `evidence: [{assumption, result}]` to re-score.
- Tune weights/verdicts in `api/analyze.js` (`DIMENSIONS`, `scoreIdea`).
