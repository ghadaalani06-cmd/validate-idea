# Idea Validator (Vercel + Supabase)

Evidence-first idea validation. Each user's analyses are stored separately in Supabase (row-level security).

## Setup
1. **Supabase**: create a project. SQL Editor > run `supabase/schema.sql`. Authentication > Providers: keep Email on
   (decide whether to require email confirmation). Settings > API: copy the Project URL and the `anon` public key.
   Never use or share the `service_role` key.
2. **AI provider**: pick any provider with an OpenAI-compatible `/chat/completions` endpoint. Check its CURRENT free-tier limits and terms;
   free plans can change. Note your base URL, API key and model name.
3. **GitHub**: push this folder to a new repository (do not commit `.env`).
4. **Vercel**: Add New > Project > import the repo. Add the environment variables from `.env.example`. Deploy.
5. In Supabase: Authentication > URL Configuration, add your Vercel URL as the Site URL.

## How it avoids fabricated evidence
- The AI may only cite sources that were provided (your pasted notes or real search results).
- The server removes any citation that is not in that list, and downgrades any claim with no valid source to "unresolved".
- Search snippets are weak evidence; only a customer experiment can validate demand.

## Not included yet
Arabic UI, saving experiment results, duplicate-source detection, rate limiting per user.
