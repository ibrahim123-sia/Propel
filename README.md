<div align="center">

# Propel

**The website, CRM and lead engine for real estate agencies, in one app.**

[![CI](https://github.com/ibrahim123-sia/Propel/actions/workflows/ci.yml/badge.svg)](https://github.com/ibrahim123-sia/Propel/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js-16-black?logo=next.js)
![TypeScript strict](https://img.shields.io/badge/TypeScript-strict-3178c6?logo=typescript&logoColor=white)
![Vercel or Cloudflare](https://img.shields.io/badge/runs%20on-Vercel%20%7C%20Cloudflare-black?logo=vercel)
![License: proprietary](https://img.shields.io/badge/license-proprietary-lightgrey)

**[Live demo → propel-realestate-demo.vercel.app](https://propel-realestate-demo.vercel.app)**

</div>

One agency installs Propel and runs its whole business from it: listings and projects, the public
website and blog, SEO, leads from every channel, viewings, the customer area and buyer tools, with
an AI assistant for visitors and another for the team.

<p align="center">
  <img src=".github/screenshots/home.jpg" alt="The demo agency's home page with the search card" width="49%">
  <img src=".github/screenshots/admin-dashboard.jpg" alt="The admin dashboard with KPIs, a leads chart and suggestions" width="49%">
</p>

---

## Contents

- [Features](#features)
- [Screenshots](#screenshots)
- [Tech stack](#tech-stack)
- [Getting started](#getting-started)
- [Demo data](#demo-data)
- [Configuration](#configuration)
- [Using Propel from Claude (MCP)](#using-propel-from-claude-mcp)
- [Scripts](#scripts)
- [Testing](#testing)
- [Deployment](#deployment)
- [Architecture](#architecture)
- [Project structure](#project-structure)
- [Documentation](#documentation)
- [Contributing, security and license](#contributing-security-and-license)

## Features

| Area                    | What it does                                                                                                                                                                                                                     | Status    |
| ----------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| Public website          | Search for sale, rent and off-plan with filters in the URL, a map with price pins and draw-your-area, commute search, property, project, developer and agent pages, currency switcher, structured data, share cards, helpful 404 | Available |
| Languages               | English plus Arabic, German, Russian and Hindi, each at its own address (/ar/...), right to left for Arabic, hreflang in the sitemaps; content translated in the admin with AI drafts, translated customer emails                | Available |
| Listings and projects   | Listing editor with autosave and publish rules, media library, payment plans, nearby places with travel times, CSV import and export, listing feeds (Property Finder, Bayut, any XML/JSON/CSV), projects with unit types         | Available |
| Website builder and SEO | Page builder with every section type, blog, area guides, testimonials and FAQs, menus and footer, sitemap, robots, redirects with real 301s, 404 monitor and SEO report                                                          | Available |
| Leads and CRM           | A lead from every source with first and last touch attribution, dedupe, assignment, scoring with reasons, response timer, follow-up sequences, leads board, inbox (WhatsApp, email, portals, social forms, website chat)         | Available |
| Viewings                | Online booking at real free times, reminders, calendar invites, a private link to move or cancel, admin calendar, Google Calendar sync                                                                                           | Available |
| Marketing               | Campaign links with QR codes, campaign report, newsletter with double opt-in, editable message templates                                                                                                                         | Available |
| Customer area           | Saved homes and shareable lists, saved searches with instant, daily and weekly alerts, price-drop and status alerts, compare, tours, data download and account deletion; installs as an app with push notifications              | Available |
| Buyer tools             | Mortgage and rental-return calculators, compare page, branded PDF brochures and payment schedules, price trends                                                                                                                  | Available |
| AI                      | Customer assistant on the website and WhatsApp in the visitor's language, admin assistant with preview and confirm, AI writing and translation helpers, AI impact card, MCP server                                               | Available |
| Team and reports        | Roles (owner, manager, agent, marketing), dashboard KPIs and setup checklist, reports with CSV and PDF export, weekly report email                                                                                               | Available |

Everything the agency sees is configurable from Settings: branding, market (currency, units,
time zone), contact details, integrations, lead rules and AI behaviour. Nothing about a market or
an agency is hard-coded.

## Screenshots

All taken from the demo agency (Haven & Dune) on the production build. Refresh them with
`SCREENSHOTS=1 E2E_MODE=prod pnpm exec playwright test tests/e2e/screenshots.spec.ts`.

| Search with the map                                                                                            | A listing                                                                                            |
| -------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| ![Homes for sale with filters, list and map with price clusters](.github/screenshots/search.jpg)               | ![A listing page with the gallery, key facts and the agent card](.github/screenshots/property.jpg)   |
| **The property editor**                                                                                        | **The admin assistant**                                                                              |
| ![The property editor with sections, completeness and autosave](.github/screenshots/admin-property-editor.jpg) | ![The admin assistant answering a question about a listing](.github/screenshots/admin-assistant.jpg) |

<p align="center">
  <img src=".github/screenshots/property-phone.jpg" alt="A listing on a phone with the sticky Book a tour and WhatsApp bar" width="300">
</p>

## Tech stack

| Layer     | Choice                                                                                                   |
| --------- | -------------------------------------------------------------------------------------------------------- |
| Framework | Next.js 16 (App Router, Cache Components, Server Actions), React 19, TypeScript in strict mode           |
| UI        | Tailwind CSS v4, shadcn/ui, design tokens generated from the Branding settings                           |
| Data      | PostgreSQL with PostGIS, pgvector, pg_trgm and unaccent; Drizzle ORM and migrations                      |
| Auth      | Better Auth: email and password, email verification, TOTP two-step verification for admins               |
| Hosting   | Vercel (Node), or Cloudflare Workers via OpenNext with Queues, Hyperdrive and Cron Triggers; files on R2 |
| Maps      | MapLibre GL with terra-draw; Google Maps Platform (Geocoding, Places, Routes) from the server only       |
| Email     | SMTP (Gmail with an app password works) with React Email templates                                       |
| PDF       | Headless Chromium: @sparticuz/chromium on Vercel, Browser Rendering on Workers, Playwright locally       |
| Quality   | Vitest (unit and integration), Playwright (end to end), ESLint, Prettier, GitHub Actions                 |

## Getting started

### Prerequisites

- Node.js 22 or newer (developed on Node.js 24)
- pnpm 12 (`corepack enable` picks the version pinned in `package.json`)

No Docker or local PostgreSQL install is needed: the development database is PostgreSQL 18
compiled to WebAssembly (PGlite), with the same extensions as production.

### Run it locally

```bash
pnpm install
cp .env.example .env.local      # fill BETTER_AUTH_SECRET, SECRETS_ENCRYPTION_KEY, INTERNAL_JOB_SECRET
pnpm db:start                   # terminal 1: database on 127.0.0.1:5433 (data in ~/.propel/pglite)
pnpm db:migrate
pnpm db:seed                    # optional: the demo agency (see below)
pnpm dev                        # terminal 2: http://localhost:3000
pnpm dev:cron                   # optional terminal 3: the every-minute scheduler
```

Generate each secret with:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"
```

To start without demo data, create the first admin instead of seeding:

```bash
pnpm admin:create --email you@agency.com --name "Your Name"   # prints a generated password
```

Admins sign in at `/sign-in` and set up two-step verification at first sign-in. Customers
sign up at `/sign-up`. Until a mail server is set, no email leaves the machine: messages are
stored in the `email_log` table (status `mocked`). Set `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER` and
`SMTP_PASSWORD` (`.env.local`, or Worker secrets in production) to send them.

## Demo data

`pnpm db:seed` loads **Haven & Dune**, a fictional agency with listings, projects, developers,
agents, pages, blog posts, leads, viewings, campaign data and customers. Passwords are generated
and printed once at the end of the run; two-step verification is off for the demo accounts.

| Account                     | Role            |
| --------------------------- | --------------- |
| `admin@demo.propel`         | Admin (owner)   |
| `staff@demo.propel`         | Admin           |
| `viewer@demo.propel`        | Read-only admin |
| `mina@demo.propel`          | Customer        |
| `omar.customer@demo.propel` | Customer        |
| `lucy@demo.propel`          | Customer        |

Each demo customer has saved homes, a saved search and a past tour.

Use `pnpm db:seed --reset` to replace the demo data in an existing database.

## Configuration

- **Environment variables** cover only what the app needs to start (database, auth and
  encryption secrets, internal job secret, Turnstile). They are documented in
  [`.env.example`](.env.example). Only `pnpm preview` (the app inside the local Workers
  runtime) also needs a `.dev.vars` file with the line `NEXTJS_ENV=development`.
- **Integration keys** (Google Maps, WhatsApp, Meta and TikTok lead forms, Google
  Calendar, the AI provider) are not environment variables. Admins enter them in
  Settings → Integrations, and they are stored encrypted (AES-256-GCM) in the database.
- **AI providers**: Groq, Google Gemini, xAI Grok or Anthropic Claude, chosen in Settings →
  Integrations → AI provider, with an optional backup provider that answers when the main one
  fails. A key saved there wins; without one, the provider's environment variable is used
  (`GROQ_API_KEY`, `GEMINI_API_KEY`, `XAI_API_KEY`, `ANTHROPIC_API_KEY`), which suits local
  development. WhatsApp voice notes are transcribed with Groq's Whisper, or with Gemini.

## Using Propel from Claude (MCP)

Propel is an MCP server at `/api/mcp` (Streamable HTTP, JSON responses). It offers the admin
assistant's tools: questions about leads, listings and reports, and changes that are only
proposed until an admin confirms them.

1. In **Settings → Admin users**, create a personal API token. "Read" tokens see the read tools;
   "Read + propose" tokens can also prepare changes and confirm them with `confirm_action`.
   The token is shown once.
2. Keep **Settings → AI → MCP** switched on (it is by default). The write actions offered
   follow the same "Allowed actions" checkboxes as the admin assistant.
3. Add the server to your MCP client. For Claude Code:

   ```bash
   claude mcp add --transport http propel https://your-domain.example/api/mcp \
     --header "Authorization: Bearer lnt_your_token"
   ```

   For a client that reads a JSON config:

   ```json
   {
     "mcpServers": {
       "propel": {
         "type": "http",
         "url": "https://your-domain.example/api/mcp",
         "headers": { "Authorization": "Bearer lnt_your_token" }
       }
     }
   }
   ```

A write tool never changes anything by itself: it returns a proposal id and a preview. The
change waits in the admin (and in `list_pending_actions`) until an admin confirms it, and the
audit log records it with the AI as the actor and the confirming admin. Deleting, settings,
users, bulk exports and publishing are not available to the AI at all.

## Scripts

| Script                                                   | What it does                                                    |
| -------------------------------------------------------- | --------------------------------------------------------------- |
| `pnpm dev`                                               | Next.js development server                                      |
| `pnpm db:start [--memory]`                               | Local PostgreSQL 18 (PGlite) server                             |
| `pnpm db:migrate` / `pnpm db:generate`                   | Apply / create migrations (Drizzle Kit)                         |
| `pnpm db:check-migrations`                               | Flag migrations that would break the running version            |
| `pnpm db:seed [--reset]`                                 | Load the demo agency                                            |
| `pnpm db:reset --yes`                                    | Drop everything and re-apply migrations (refuses in production) |
| `pnpm admin:create --email … [--name …]`                 | Create or promote an admin                                      |
| `pnpm setup:fresh` / `pnpm health`                       | Set up an empty install / check a running install               |
| `pnpm dev:cron`                                          | Call the cron endpoint every minute (stands in for the Worker)  |
| `pnpm ai:eval`                                           | Run the AI eval set (`AI_EVAL_PROVIDER=groq` etc. for a model)  |
| `pnpm demo:reset [--preset=…]`                           | Reseed the public demo (`DEMO_MODE=true`, `DEMO_PASSWORD`)      |
| `pnpm demo:remove`                                       | Remove the demo data before going live                          |
| `pnpm translate:content <code>`                          | Translate the site content into a language with the AI          |
| `pnpm translations:export <code> <file>`                 | Export a language's content translations as JSON                |
| `pnpm ai:backfill` / `pnpm ai:prompts`                   | Rebuild the search index / bundle the prompt files              |
| `pnpm lint` / `pnpm typecheck` / `pnpm format:check`     | Quality checks                                                  |
| `pnpm test:unit` / `pnpm test:integration` / `pnpm test` | Vitest (integration tests use an in-memory database)            |
| `pnpm test:e2e`                                          | Playwright (starts its own database and app on port 3200)       |
| `pnpm preview` / `pnpm deploy` / `pnpm deploy:staging`   | Build with OpenNext and preview or deploy to Cloudflare         |

## Testing

- **Unit tests** (`tests/unit`): pure logic such as attribution channels, scoring, slots and
  time zones, money and units, permissions, redirects, search parameters and settings schemas.
- **Integration tests** (`tests/integration`): server code against a real PostgreSQL (PGlite):
  lead pipeline, viewings, alerts, accounts, settings and audit, auth flows, the seed, PDF
  rendering.
- **End-to-end tests** (`tests/e2e`): the main journeys in Chromium on desktop and phone sizes
  against a production build, with a Lighthouse report for the property page.

Every push and pull request runs lint, types, formatting, a schema-vs-migrations check, unit and
integration tests, a dependency audit, Playwright against a production build, and the Cloudflare
Workers bundle ([`.github/workflows/ci.yml`](.github/workflows/ci.yml)). After a merge to `main`,
[`migrate.yml`](.github/workflows/migrate.yml) applies new migrations to production; every
migration must work with both the old and the new code (add first, remove in a later release).

## Deployment

**Vercel** (recommended; the live demo runs there): import the repository, set the environment
variables and deploy. Step by step, with the domain, email, WhatsApp, Google and AI setup, in
[`docs/INSTALL.md`](docs/INSTALL.md); backups, updates and logs in
[`docs/OPERATIONS.md`](docs/OPERATIONS.md). Pull requests get a Vercel preview on its own Neon
branch, never the production database.

**Cloudflare Workers**: production builds run on Linux (CI or WSL): OpenNext's bundler creates symlinks, which Windows
only allows in Developer Mode.

1. Create a Neon project (PostgreSQL 16 or newer). The first migration enables the PostGIS,
   pgvector, pg_trgm and unaccent extensions.
2. In Cloudflare, create the R2 buckets (`propel-cache`, `propel-media`, plus `-staging`
   variants), the queues (`propel-jobs`, `propel-jobs-dlq`, plus `-staging` variants) and a
   Hyperdrive configuration pointing at Neon (`wrangler hyperdrive create`).
3. Set the Worker secrets for each environment, for example
   `wrangler secret put BETTER_AUTH_SECRET --env staging`, and likewise `SECRETS_ENCRYPTION_KEY`,
   `INTERNAL_JOB_SECRET`, `TURNSTILE_SECRET_KEY`, `BETTER_AUTH_URL` and `APP_URL`.
4. In the GitHub repository, add the secrets `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`,
   `STAGING_DATABASE_URL` and `HYPERDRIVE_ID_STAGING`, and the variables `STAGING_APP_URL`,
   `TURNSTILE_SITE_KEY` and `DEPLOY_STAGING=true`. Every push to `main` then migrates the staging
   database and deploys once all checks pass.
5. Create the first admin against the deployed database:
   `DATABASE_URL=<neon url> pnpm admin:create --email you@agency.com`, then sign in at
   `/admin`, set up two-step verification and fill in Settings (general, market, contact,
   integrations). Optionally load a demo with `pnpm db:seed --preset=haven-dune`.
   Run migrations and seeds from your machine against Neon's **direct** endpoint (the host
   without `-pooler`): the pooled endpoint drops long-running connections, which ends a
   seed half way with `ECONNRESET`. The app itself can use either.
6. AI: pick the provider and backup in Settings → Integrations and paste their keys there, or
   set them as Worker secrets (`wrangler secret put GROQ_API_KEY --env staging`). The search
   index uses Workers AI (the `AI` binding), chosen in the same screen.
7. Public demo only: set `DEMO_MODE=true` on the host, and the secrets listed at the top of
   [`.github/workflows/demo-reset.yml`](.github/workflows/demo-reset.yml) (the demo database,
   `DEMO_PASSWORD`, R2 S3 keys or a Cloudflare API token with R2 edit for the media bucket, the
   app URL and its secrets). Client installs never get these secrets, so they never reset.
   The workflow then reseeds the demo every night; "Switch demo market" on the System page
   picks the preset for the next run.

## Architecture

- **One Next.js app** serves the public site (`app/[lang]/(site)`), the customer area
  (`app/[lang]/(account)`), the admin portal (`app/admin`) and the API (`app/api`).
- **Feature modules** in `features/` hold each domain's schema validation, queries, server
  actions and jobs; pages and components stay thin.
- **Caching** uses Cache Components: public data is cached with tags and revalidated precisely
  when an admin changes it. On Cloudflare, entries live in R2 behind the regional cache, and tags
  in sharded Durable Objects ([`open-next.config.ts`](open-next.config.ts)).
- **Background work**: on Vercel, jobs run right after the request (`JOBS_DRIVER=inline`) and a
  daily cron catches up. On Workers, [`worker/index.ts`](src/worker/index.ts) wraps the OpenNext handler and adds
  the Queue consumer and an every-minute Cron trigger. Both call internal routes protected by
  `INTERNAL_JOB_SECRET`, so jobs run inside the Next.js bundle with retries and a dead-letter
  queue ([`jobs/`](src/jobs)).
- **Security**: every admin page, action and route checks permissions on the server, inputs are
  validated with Zod, admin changes are written to an append-only audit log, and integration
  secrets are encrypted at rest.

## Project structure

```
src/
  app/          routes: [lang] public website and customer area (one folder per language), admin portal, api
  components/   ui (shadcn), site (with the page-builder sections), account, admin, maps, forms
  features/     one folder per domain module: queries, actions, validation, jobs, the AI layer
  db/           Drizzle schema, migrations and the demo seed
  lib/          auth, permissions, i18n, tokens, money and units, storage, PDF, rate limits, audit
  jobs/         job registry, runner and cron schedule
  emails/       React Email templates
  worker/       Cloudflare Worker entry (queue consumer and cron)
  middleware.ts edge middleware (sign-in redirect, visitor id, redirects, CSP)
scripts/
  setup/        fresh install, first admin, health check
  db/           local and test database servers, reset
  demo/         demo reset and removal, seed photos
  ai/           prompt bundle, search index backfill, eval set
  i18n/         content translation and export
  dev/          local cron, e2e server, screenshot and console checks
  ci/           CI step runner
  lib/          shared helpers (env loading, paths, PGlite, test database)
deploy/         the Workers redirect to the Vercel demo
docs/           install, admin, architecture, operations, handover and customizing guides
patches/        pnpm patches for Next.js and OpenNext
public/         static files (favicon, service worker, offline page)
tests/          unit, integration, end-to-end and AI eval tests
.github/        CI workflow, issue and pull request templates, contributing and security guides
```

Configuration files (Next.js, TypeScript, ESLint, Prettier, Vitest, Playwright, Drizzle,
Wrangler) stay at the root, as the tools expect.

## Documentation

- [`docs/INSTALL.md`](docs/INSTALL.md): installing Propel for an agency.
- [`docs/ADMIN_GUIDE.md`](docs/ADMIN_GUIDE.md): day-to-day use of the admin.
- [`docs/OPERATIONS.md`](docs/OPERATIONS.md): backups, updates, logs and failing integrations.
- [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) and [`docs/CUSTOMIZING.md`](docs/CUSTOMIZING.md):
  how it is built and how to change it.
- [`docs/HANDOVER_CHECKLIST.md`](docs/HANDOVER_CHECKLIST.md): handing an install to an agency.
- [`CHANGELOG.md`](CHANGELOG.md): notable changes.

## Contributing, security and license

- How to set up, branch, commit and open a pull request: [`CONTRIBUTING.md`](.github/CONTRIBUTING.md).
- To report a vulnerability privately: [`SECURITY.md`](.github/SECURITY.md).
- Propel is proprietary software. See [`LICENSE`](LICENSE).
