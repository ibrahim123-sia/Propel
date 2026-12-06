# Installing Propel for an agency

This guide sets up a new Propel on the agency's **own** accounts: hosting, database, file
storage, domain, email, WhatsApp, AI. Plan about a day, most of it waiting for Meta and email
domain checks. Every account should be opened in the agency's name.

## 1. What you need

| Service                                                      | Used for                                    | Notes                                                                               |
| ------------------------------------------------------------ | ------------------------------------------- | ----------------------------------------------------------------------------------- |
| Hosting: Vercel (recommended) or a Linux server with Node 24 | The app                                     | Vercel Pro for a business site (Hobby is non-commercial).                           |
| PostgreSQL 16+ (Neon recommended)                            | All data                                    | Needs the `postgis`, `vector`, `pg_trgm` and `unaccent` extensions (Neon has them). |
| Cloudflare R2 (or any S3-compatible bucket)                  | Photos, floor plans, PDFs                   | One bucket, plus an API token with read and write on it.                            |
| A domain                                                     | The website and admin                       | e.g. `www.agency.com`.                                                              |
| SMTP mailbox (Google Workspace, Microsoft 365, Zoho…)        | Emails to visitors and the team             | An app password, not the main password.                                             |
| Meta Business + WhatsApp Cloud API                           | WhatsApp inbox, alerts, follow-ups          | Optional. Templates need Meta's approval (step 8).                                  |
| Google Cloud project                                         | Maps, Calendar, Google sign-in              | Optional.                                                                           |
| AI provider key                                              | Website assistant, admin assistant, scoring | Cloudflare Workers AI, Groq, Gemini, Anthropic or xAI.                              |

## 2. Get the code

```bash
git clone <the agency's copy of the repository> propel
cd propel
pnpm install
cp .env.example .env.local
```

Keep the agency's copy linked to the core repository as `upstream` so updates can be merged later
(see `CUSTOMIZING.md`).

## 3. Environment variables

Set these in the host (Vercel: Project → Settings → Environment Variables; a server: `.env.local`
or the service file). Secrets are generated with
`node -e "console.log(require('crypto').randomBytes(32).toString('base64'))"`.

| Variable                                                                 | Required    | What it is                                                                                                                                                                                                               |
| ------------------------------------------------------------------------ | ----------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `APP_URL`                                                                | yes         | The site's address, e.g. `https://www.agency.com`.                                                                                                                                                                       |
| `BETTER_AUTH_URL`                                                        | yes         | Same as `APP_URL`.                                                                                                                                                                                                       |
| `BETTER_AUTH_SECRET`                                                     | yes         | Random secret for sign-in sessions. Never change it once live (everyone is signed out).                                                                                                                                  |
| `SECRETS_ENCRYPTION_KEY`                                                 | yes         | Random 32-byte key (base64). Encrypts the integration keys saved in Settings. Keep a copy offline.                                                                                                                       |
| `INTERNAL_JOB_SECRET`                                                    | yes         | Random secret the scheduler uses to call `/api/internal/cron`.                                                                                                                                                           |
| `CRON_SECRET`                                                            | Vercel      | Same value as `INTERNAL_JOB_SECRET` (Vercel Cron sends it).                                                                                                                                                              |
| `DATABASE_URL`                                                           | yes         | PostgreSQL connection string (Neon: the pooled host for the app).                                                                                                                                                        |
| `AGENCY_ID`                                                              | no          | A UUID that never changes; the default is fine for one agency.                                                                                                                                                           |
| `PROPEL_ENV`                                                             | yes         | `production` (or `staging` for a test copy, which is not indexed by search engines).                                                                                                                                     |
| `STORAGE_DRIVER`                                                         | yes         | `r2`.                                                                                                                                                                                                                    |
| `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET` | yes         | The bucket and its API token.                                                                                                                                                                                            |
| `JOBS_DRIVER`                                                            | yes         | `inline` on Vercel and servers.                                                                                                                                                                                          |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`                   | for email   | Implicit TLS (port 465). Without them emails stay in the email log.                                                                                                                                                      |
| `EMAIL_DELIVERY`                                                         | no          | `off` pauses all outgoing email (kept in the log).                                                                                                                                                                       |
| `NEXT_PUBLIC_TURNSTILE_SITE_KEY`, `TURNSTILE_SECRET_KEY`                 | recommended | Cloudflare Turnstile against spam on forms and sign-in. `off` disables it. Add the domain to the widget.                                                                                                                 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`                               | optional    | Google sign-in for customers and Google Calendar.                                                                                                                                                                        |
| `WEB_PUSH_PUBLIC_KEY`, `WEB_PUSH_PRIVATE_KEY`, `WEB_PUSH_SUBJECT`        | optional    | Phone notifications for the team: `npx web-push generate-vapid-keys` gives the pair (the private key is a secret: host env only, never in git); subject `mailto:it@agency.com` (default `mailto:noreply@<your domain>`). |
| `CLOUDFLARE_ACCOUNT_ID`, `CLOUDFLARE_AI_TOKEN`                           | optional    | Workers AI over its API (Workers AI: Read permission).                                                                                                                                                                   |
| `GROQ_API_KEY`, `GEMINI_API_KEY`, `ANTHROPIC_API_KEY`, `XAI_API_KEY`     | optional    | AI providers; they can also be saved in Settings → Integrations.                                                                                                                                                         |
| `DEMO_MODE`                                                              | no          | Leave unset. `true` only on the public demo.                                                                                                                                                                             |

## 4. Database

Run migrations and the base data from your machine against the **direct** database host (Neon:
the host without `-pooler`):

```bash
DATABASE_URL=<direct url> pnpm setup:fresh --admin-email owner@agency.com --admin-name "Owner"
```

This applies every migration, adds the pipeline stages and creates the first admin (its password
is printed once). Run `pnpm db:migrate` the same way before deploying any later version.

## 5. Deploy

**Vercel**: import the repository, set the variables above for Production, deploy. `vercel.json`
already schedules `/api/internal/cron` once a day (Hobby's limit). On Pro, change the schedule to
every 15 minutes (`*/15 * * * *`) so reminders and follow-ups run on time.

**Own server**: `pnpm build && pnpm start` behind nginx or Caddy with HTTPS. Add a cron entry that
calls the scheduler every minute:

```cron
* * * * * curl -fsS -X POST -H "Authorization: Bearer $INTERNAL_JOB_SECRET" -H "content-type: application/json" -d '{}' https://www.agency.com/api/internal/cron >/dev/null
```

## 6. Domain and SSL

Point the domain at the host (Vercel: Project → Domains; it issues the certificate). Set
`APP_URL` and `BETTER_AUTH_URL` to the final address and redeploy. Add the domain to the Turnstile
widget and to the Google OAuth client's allowed origins.

## 7. Email domain

Use a mailbox on the agency's domain. In the domain's DNS add the provider's SPF and DKIM records
and a DMARC record (`v=DMARC1; p=quarantine; rua=mailto:dmarc@agency.com`). Send a test from
Settings → Integrations → Email → "Test connection".

## 8. WhatsApp Cloud API

1. In Meta Business Manager create a WhatsApp Business account and a phone number; verify the
   business.
2. Create a system user with `whatsapp_business_messaging` and `whatsapp_business_management`,
   and a permanent access token.
3. In Settings → Integrations → WhatsApp enter the phone number ID, business account ID and the
   token; copy the webhook URL and verify token shown there into Meta's webhook settings
   (subscribe to `messages`).
4. Create message templates in Meta (Utility or Marketing) for the messages Propel sends outside
   the 24-hour window: `lead.auto_reply`, `viewing.confirmed`, `viewing.reminder`, the three
   follow-ups (`followup.check_in`, `followup.homes`, `followup.last`) and the team alerts you
   want. The wording is in Settings → Message templates. After Meta approves them, map each one
   (name, language, variables) in Settings → Integrations → WhatsApp templates.

## 9. Google (Maps, Calendar, sign-in)

- **Maps**: a key with Maps JavaScript, Places, Geocoding and Routes APIs, restricted to the
  domain; a second, server key for travel times. Paste them in Settings → Integrations.
- **Calendar and sign-in**: an OAuth client (Web), redirect URIs
  `https://www.agency.com/api/auth/callback/google` and
  `https://www.agency.com/api/integrations/google/callback`. Set `GOOGLE_CLIENT_ID` and
  `GOOGLE_CLIENT_SECRET`; publish the OAuth consent screen.

## 10. AI provider

Settings → Integrations → AI: choose the provider and a backup, paste the keys (or use the
environment variables), and set the monthly spend limit. Settings → AI decides what the
website assistant and the admin assistant may do.

## 11. Finish

Sign in at `/sign-in`, turn on two-step verification, and work through the setup checklist on
the dashboard (market preset, branding, contact and office hours, modules, agents, listings,
integrations, legal pages). Then run Settings → System → **Run the health check** (or
`pnpm health` on the server) until every line is OK.
