---
name: Email analysis API compatibility
description: Provider and schema compatibility decisions for the MailMind email intelligence endpoint.
---

The email analysis endpoint uses Google Gemini through a server-side REST request with `GEMINI_API_KEY`, strict JSON parsing, and generated Zod validation before responses reach the client. Score fields are bounded numbers from 0 to 100 rather than OpenAPI integers because the workspace's generated Zod target does not support `z.int()`.

**Why:** The application must keep provider credentials off the client and the workspace combines a newer OpenAPI generator with an older Zod runtime.

**How to apply:** Preserve the bounded score contract and validate every model response at the server boundary; keep the Gemini credential server-side.