# MailMind AI

MailMind AI analyzes pasted emails for urgency, action items, deadlines, security risk, sentiment, and a grounded suggested reply.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `DATABASE_URL` — Postgres connection string

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- API: Express 5
- DB: PostgreSQL + Drizzle ORM
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)

## Where things live

- `artifacts/mailmind-ai/src/App.tsx` — responsive MailMind dashboard and user interactions
- `artifacts/mailmind-ai/src/index.css` — MailMind visual theme and motion utilities
- `artifacts/api-server/src/routes/email.ts` — secure AI analysis endpoint and enterprise analysis prompt
- `lib/api-spec/openapi.yaml` — source of truth for the email analysis contract
- `MAILMIND_OPENAI_API_KEY` — server-only provider credential stored as a Replit Secret

## Architecture decisions

- Email analysis runs server-side so provider credentials never reach the browser.
- The response is validated against the generated API schema before it is returned to the UI.
- Empty arrays and `UNKNOWN` are used for genuinely undetermined information instead of fabricated details.

## Product

Users can paste an email or load one of four samples, analyze it with structured AI output, review priority and phishing signals, copy a suggested reply, and clear the workspace.

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

_Populate as you build — sharp edges, "always run X before Y" rules._

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
