# ValidateX — AI Business Idea Validator

**Validate your idea. Research the market. Build with evidence.**

ValidateX is a bilingual English–Arabic business idea validation platform designed to help founders evaluate business opportunities before investing significant time or money.

## Features

- **Fully bilingual interface:** English and Arabic, with right-to-left (RTL) layout support.
- **Business idea assessment:** Describe your idea, the problem it solves, and your proposed solution.
- **Market analysis:** Identify target customers, market opportunities, demand assumptions, and market risks.
- **Founder skills assessment:** Evaluate your experience, technical skills, available time, budget, and resource gaps.
- **Competitor analysis:** Identify alternatives and differentiate your business.
- **Business model evaluation:** Explore revenue streams, pricing, costs, and potential profitability.
- **Validation experiments:** Generate practical experiments and customer interview questions.
- **Risk assessment:** Highlight assumptions, uncertainties, and potential obstacles.
- **Validation report:** Review the assessment and copy the report for future reference.

## Technology Stack

- HTML5
- CSS3
- JavaScript
- Vercel for deployment
- Supabase for planned authentication and database integration
- OpenRouter-powered AI idea analysis and assistant chat (requires a server-side API key)
- Evidence-led scoring, assumptions and practical validation experiments

## Getting Started

### 1. Download the project

Download or clone this repository to your computer.

### 2. Run locally

Open `index.html` in your browser.

No build tools are required for the HTML interface. The AI endpoints run as Vercel serverless functions.

### 3. Deploy to Vercel

1. Upload the project to a GitHub repository.
2. Import the repository into Vercel.
3. Deploy the project.
4. In Vercel, open **Project → Settings → Environment Variables** and add `OPENROUTER_API_KEY` with a key from [OpenRouter Console](https://openrouter.ai/keys). The app selects `openrouter/free`, which routes to an available free model. Free model availability and rate limits can change; the current free tier is limited (typically 50 requests/day).
5. Redeploy after saving the variables.
6. Open the generated URL to test the application.

## How It Works

1. Enter your business idea.
2. Describe the target market and customer problem.
3. Assess your skills, experience, budget, and resources.
4. Review market assumptions, competitors, and business risks.
5. Examine the validation score and recommendations.
6. Run experiments and collect real customer evidence.
7. Update the assessment as new evidence becomes available.

## Research Integrity

ValidateX aims to distinguish between verified evidence, reasonable estimates, and untested assumptions.

A score is an assessment aid, not proof that a business will succeed. Market claims should be supported by credible sources, and research limitations should be disclosed.

## Current Development Status

**Prototype stage**

The bilingual interface calls `/api/analyze` for the six-dimension AI assessment and `/api/chat` for the assistant. Both endpoints use the server-side `OPENROUTER_API_KEY`; the browser never receives the secret. AI requests are not saved to a user account in this prototype. The analysis score is decision support, not proof of demand or a probability of success.

## Roadmap

- [ ] Complete English and Arabic translations
- [ ] Integrate Supabase authentication
- [ ] Save ideas and reports to the database
- [ ] Add evidence-linked web research
- [ ] Add competitor discovery and comparison
- [ ] Implement market sizing with transparent assumptions
- [ ] Add founder skills and resource-gap analysis
- [ ] Add customer interview and experiment tracking
- [ ] Improve accessibility and mobile experience
- [ ] Deploy a production-ready version

## Cost-Conscious Development

The prototype is designed to begin with minimal infrastructure. The AI endpoints are configured to use OpenRouter's free-model router (`openrouter/free`), not paid model IDs. Free models are rate-limited and may be temporarily unavailable; no hosted API can promise unlimited free usage. Keep the OpenRouter key in Vercel Environment Variables only; never commit it or paste it into the browser.

## Contributing

Suggestions, bug reports, and contributions that improve evidence quality, usability, accessibility, or Arabic localization are welcome.

## Disclaimer

ValidateX provides decision-support information for business planning. It does not guarantee market demand, profitability, or commercial success. Founders should independently verify important findings before making financial or business decisions.

---

**ValidateX — Turn business ideas into testable opportunities.**
