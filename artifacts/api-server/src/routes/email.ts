import { Router, type IRouter } from "express";
import { AnalyzeEmailBody, AnalyzeEmailResponse } from "@workspace/api-zod";

const router: IRouter = Router();

const SYSTEM_PROMPT = `You are an enterprise email intelligence engine.

Analyze the complete email and return ONLY valid JSON. Do not use markdown fences, commentary, or extra keys.

Return exactly this shape:
{
  "summary": "string",
  "priority": "LOW | MEDIUM | HIGH",
  "priority_score": 0,
  "category": "string",
  "action_items": ["string"],
  "deadlines": ["string"],
  "phishing_risk": "SAFE | SUSPICIOUS | PHISHING",
  "phishing_score": 0,
  "phishing_reasons": ["string"],
  "sentiment": "POSITIVE | NEUTRAL | NEGATIVE",
  "reply_intent": "string",
  "suggested_reply": "string"
}

Never invent dates, tasks, sender details, or facts. If something genuinely cannot be determined, use an empty array or "UNKNOWN". Never return null when the email contains enough information.

Priority rules:
- HIGH: deadlines within 48 hours, interviews, exams, financial/security alerts, or direct urgent action required.
- MEDIUM: action required but not urgent.
- LOW: informational or promotional emails.

For phishing detection, assess and explain specific evidence such as suspicious links, credential requests, urgency/manipulation, sender/domain mismatch, and unusual requests. Use SAFE when there are no meaningful warning signs, SUSPICIOUS when there are some warning signs but the evidence is incomplete, and PHISHING when the email strongly appears malicious.

Scores are numbers from 0 to 100. Keep the suggested reply concise, professional, and grounded only in the email. For phishing emails, do not suggest clicking links or sharing information.`;

function extractJson(content: string): unknown {
  const trimmed = content.trim();
  const withoutFence = trimmed
    .replace(/^```(?:json)?\s*/i, "")
    .replace(/\s*```$/i, "")
    .trim();
  return JSON.parse(withoutFence);
}

router.post("/email/analyze", async (req, res): Promise<void> => {
  const parsed = AnalyzeEmailBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: "Please provide an email with at least 10 characters." });
    return;
  }

  const apiKey = process.env.MAILMIND_OPENAI_API_KEY;
  if (!apiKey) {
    req.log.error("OPENAI_API_KEY is not configured");
    res.status(503).json({ error: "AI analysis is not configured yet." });
    return;
  }

  try {
    const response = await fetch("https://api.openai.com/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "gpt-5.4-mini",
        response_format: { type: "json_object" },
        messages: [
          { role: "system", content: SYSTEM_PROMPT },
          { role: "user", content: `EMAIL:\n${parsed.data.email}` },
        ],
      }),
    });

    if (!response.ok) {
      const detail = await response.text();
      req.log.error({ status: response.status, detail: detail.slice(0, 300) }, "OpenAI request failed");
      res.status(502).json({ error: "The AI provider could not analyze this email. Please try again." });
      return;
    }

    const payload = (await response.json()) as {
      choices?: Array<{ message?: { content?: string | null } }>;
    };
    const content = payload.choices?.[0]?.message?.content;
    if (!content) {
      req.log.error("OpenAI returned no analysis content");
      res.status(502).json({ error: "The AI returned an empty analysis. Please try again." });
      return;
    }

    const result = AnalyzeEmailResponse.safeParse(extractJson(content));
    if (!result.success) {
      req.log.error({ issues: result.error.issues }, "OpenAI returned invalid analysis JSON");
      res.status(502).json({ error: "The AI returned an invalid analysis. Please try again." });
      return;
    }

    res.json(result.data);
  } catch (error) {
    req.log.error({ err: error }, "Email analysis failed");
    res.status(500).json({ error: "Something went wrong while analyzing the email." });
  }
});

export default router;