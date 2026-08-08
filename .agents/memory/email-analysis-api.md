---
name: Email analysis API compatibility
description: Provider and schema compatibility decisions for the MailMind email intelligence endpoint.
---

The email analysis endpoint uses a current OpenAI text model through a server-side fetch, with strict JSON parsing and generated Zod validation before responses reach the client. Score fields are bounded numbers from 0 to 100 rather than OpenAPI integers because the workspace's generated Zod target does not support `z.int()`.

**Why:** The workspace combines a newer OpenAPI generator with an older Zod runtime, and generated integer schemas fail the library typecheck even though code generation succeeds.

**How to apply:** Preserve the bounded score contract and validate every model response at the server boundary; do not expose the provider key in frontend code.