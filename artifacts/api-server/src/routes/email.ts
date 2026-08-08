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

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    req.log.error("GEMINI_API_KEY is not configured");
    res.status(503).json({ error: "AI analysis is not configured yet." });
    return;
  }

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-3-flash-preview:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        contents: [
          {
            role: "user",
            parts: [
              {
                text: `${SYSTEM_PROMPT}\n\nEMAIL:\n${parsed.data.email}`,
              },
            ],
          },
        ],
        generationConfig: {
          responseMimeType: "application/json",
        },
      }),
      },
    );

    if (!response.ok) {
      const detail = await response.text();
      req.log.error(
        { status: response.status, detail: detail.slice(0, 300) },
        "Gemini request failed",
      );
      res
        .status(502)
        .json({ error: "The AI provider could not analyze this email. Please try again." });
      return;
    }

    const payload = (await response.json()) as {
      candidates?: Array<{
        content?: {
          parts?: Array<{ text?: string }>;
        };
      }>;
    };
    const content = payload.candidates?.[0]?.content?.parts
      ?.map((part) => part.text ?? "")
      .join("")
      .trim();
    if (!content) {
      req.log.error("Gemini returned no analysis content");
      res.status(502).json({ error: "The AI returned an empty analysis. Please try again." });
      return;
    }

    const result = AnalyzeEmailResponse.safeParse(extractJson(content));
    if (!result.success) {
      req.log.error({ issues: result.error.issues }, "Gemini returned invalid analysis JSON");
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