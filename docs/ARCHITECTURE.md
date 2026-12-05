# Architecture

For the developers who look after an agency's Propel.

## Stack

Next.js 16 (App Router, Cache Components, TypeScript strict), Tailwind CSS 4, PostgreSQL with
Drizzle ORM (PostGIS, pgvector, pg_trgm, unaccent), Better Auth (email/password, Google, TOTP),
Zod everywhere input arrives, Playwright and Vitest for tests. One deployment serves one agency
(`AGENCY_ID` is on every row).

## Folders

| Path                    | What lives there                                                                                                       |
| ----------------------- | ---------------------------------------------------------------------------------------------------------------------- |
| `src/app/(site)`        | Public website. `(account)` the customer area, `admin` the admin, `api` route handlers.                                |
| `src/features/<domain>` | Each domain's validation (`schema.ts`), reads (`queries.ts`), server actions (`actions.ts`) and jobs. Pages stay thin. |
| `src/components`        | UI: `site`, `admin`, `account`, shared `ui` (shadcn).                                                                  |
| `src/db/schema`         | Drizzle tables; `src/db/migrations` the SQL (`pnpm db:generate`). `src/db/seed` the demo presets.                      |
| `src/jobs`              | The job runner (`registry.ts`, `runner.ts`) and the scheduler (`cron.ts`).                                             |
| `src/lib`               | Auth, permissions, env, money, storage drivers, crypto, i18n dictionaries.                                             |
| `scripts`               | `setup:fresh`, `admin:create`, `demo:remove`, `health`, seeding, dev servers.                                          |

## Data model, in short

- **People**: `users` (admins and customers; `readOnly` is the demo viewer), `contacts`, `agents`.
- **CRM**: `leads` (source, stage, score, follow-up state), `lead_events` (timeline), `lead_tasks`,
  `viewings`, `conversations` and `messages` (web chat, WhatsApp, email), `approval_queue`.
- **Listings**: `properties`, `projects`, `media`, master data (`locations`, `property_types`…).
- **Content**: `pages`, `posts`, `area_guides`, `faqs`, `menus`.
- **System**: `settings` (one JSON document per group, validated by Zod), `secrets` (encrypted
  integration keys), `audit_log`, `job_runs`, `email_log`, `push_subscriptions`, `ai_usage`.

## Settings and modules

`src/features/settings/schema.ts` holds every setting with its default; `getSettings(group)` is
cached and tagged, and saving refreshes the tag. `src/features/modules/registry.ts` lists the
modules and where each one lives (public paths, admin paths, assistant tools); layouts, menus,
the sitemap, search and the assistants read it.

## Jobs and the scheduler

`enqueue()` writes a `job_runs` row and runs it (inline on Vercel/servers, Cloudflare Queues on
Workers); failed jobs retry with backoff. `src/jobs/cron.ts` lists the scheduled tasks; the host
calls `/api/internal/cron` (every minute where possible, once a day on Vercel Hobby).

## AI layer

`src/features/ai`: providers with a backup and spend limits (`config.ts`, `limits.ts`), the tool
runner (`runner.ts`), the website/WhatsApp assistant (`assistant/customer*.ts`), the admin
assistant (`assistant/admin*.ts`, write tools only propose; an admin confirms), MCP
(`mcp/server.ts`), prompts in `prompts/*.md` (bundled by `pnpm ai:prompts`), embeddings for search.

## Integrations

WhatsApp Cloud API (`features/integrations/whatsapp`), SMTP email (`lib/email`), Google Maps,
Google Calendar, social lead forms, portal email inboxes, Turnstile, web push
(`features/notifications/push.ts`). Keys are saved encrypted in Settings or come from the env.

## Tests

`pnpm test` (unit + integration on PGlite), `pnpm test:e2e` (Playwright), `pnpm typecheck`,
`pnpm lint`. CI runs all of them on every pull request.
