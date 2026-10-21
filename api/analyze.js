
import {
  askGemini,
  readBody,
  safeError,
  sendJson
} from "./_shared.js";

export default async function handler(req, res) {
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return sendJson(res, 405, {
      error: "Use POST to analyze an idea."
    });
  }

  try {
    const body = await readBody(req);

    const idea = String(body.idea || "").trim();
    const audience = String(body.audience || "").trim();
    const problem = String(body.problem || "").trim();
    const businessModel =
      String(body.businessModel || "").trim();

    const language =
      body.language === "ar" ? "Arabic" : "English";

    if (idea.length < 10) {
      return sendJson(res, 400, {
        error: "Describe your idea in at least 10 characters."
      });
    }

    if (idea.length > 6000) {
      return sendJson(res, 400, {
        error: "Please shorten your idea."
      });
    }

    const system = `
You are Idea Validator, a rigorous startup validation agent.

Respond entirely in ${language}.
Use natural modern Arabic when Arabic is selected.

Be honest. Never invent market statistics, competitor
research, customer interviews, or evidence of demand.

Give practical experiments founders can run cheaply.
The score measures readiness to test, NOT probability
of business success.

Return valid JSON only, with this schema:

{
  "summary": "Short assessment",
  "score": 0,
  "stage": "Explore",
  "problem": "Problem assessment",
  "customer": "Target customer assessment",
  "differentiation": "Differentiation assessment",
  "risks": ["Risk 1", "Risk 2"],
  "assumptions": ["Assumption 1", "Assumption 2"],
  "experiments": [
    {
      "title": "Experiment title",
      "steps": ["Step 1", "Step 2"],
      "cost": "Free or low cost",
      "successMetric": "Measurable success threshold"
    }
  ],
  "interviewQuestions": ["Question 1", "Question 2"],
  "nextSteps": ["Step 1", "Step 2"],
  "verdict": "Clear recommendation",
  "disclaimer": "Initial hypothesis, not proof of demand."
}

Provide 3 to 5 useful experiments, risks and next steps.
Be constructive, specific and candid.
`;

    const prompt = `
Evaluate this startup idea.

Idea:
${idea}

Target customer:
${audience || "Not specified"}

Problem being solved:
${problem || "Not specified"}

Potential business model:
${businessModel || "Not specified"}

Return the requested JSON assessment.
`;

    const result = await askGemini({
      system,
      prompt,
      json: true
    });

    const analysis = JSON.parse(result);

    analysis.score = Math.max(
      0,
      Math.min(100, Number(analysis.score) || 0)
    );

    return sendJson(res, 200, { analysis });

  } catch (error) {
    return safeError(res, error);
  }
}
