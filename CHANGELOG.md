# Changelog

All notable changes to Propel. Format: [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Changed

- The setup checklist is the first thing on the dashboard of a fresh install.
- The once-a-day Vercel trigger runs at 06:00 UTC instead of 17:00, outside follow-up quiet hours.
- The product is renamed to **Propel** (it was first "Lintel", then "Keyline"). Names in the
  app, emails, PDFs, docs, the package, Cloudflare resources (`propel`, `propel-cache`,
  `propel-media`, `propel-jobs`, `propel-jobs-dlq`, and `-staging`), demo logins
  (`@demo.propel`) and the local data folder (`~/.propel`) follow. Sign-in, consent and
  currency cookies, browser storage keys and `KEYLINE_*` environment variables keep working
  under their old names and move to the new ones; database objects and old migrations keep
  their names.

### Added

- German, Russian and Hindi for the public site (with Arabic, the four languages the demo
  offers); only languages whose site texts are complete can be turned on. Website ->
  Translations also covers projects and a "Names" glossary (areas, property types, facilities,
  badges, photo captions, agent titles and other short texts), drafted with AI by
  `pnpm translate:content <code>`. Cards, units, dates, payment plans, search headings and
  links inside articles follow the page's language; the chat widget starts in it.
- Customer emails in Arabic, German, Russian and Hindi, in the customer's language
  (migration 0026: users.language).
- PDF brochures, payment schedules and reports on Vercel (@sparticuz/chromium in Vercel builds
  only; they answered 503 before).
- `Migrate production` GitHub Action: new migrations reach production right after a merge to
  `main`; `pnpm db:check-migrations` (also in CI) flags migrations that would break the running
  version.
- Vercel previews use their own Neon branch and secrets, never the production database.
- Multilingual website (Phase 3.4): addresses per language (/ar/..., English unprefixed),
  Settings -> General -> Website languages, every site text in Arabic, a language switcher,
  hreflang in the sitemaps, right-to-left layout with an Arabic font for Arabic and Urdu.
  Website -> Translations for listings, posts, area guides, FAQs, menus and pages, with
  "Translate with AI" drafts. Migration 0024 (content_translations).
- Listing feeds (Phase 6): Setup -> Listing feeds imports from Property Finder XML, Bayut XML
  or any XML / JSON / CSV export with a field mapping, from an address (daily sync and "Sync
  now") or an uploaded file; matched by the feed's reference, dry run with reasons, a log per
  sync, listings that leave the feed go off-market. Export feeds at
  /feeds/property-finder.xml and /feeds/bayut.xml (permit numbers from Settings -> Market).
  Migration 0025 (listing_feeds, listing_feed_runs, properties.feed_id/external_ref).
- Staff roles (Settings -> Admin users): owner (everything), manager (all but security,
  integrations and admin users), agent (their own leads, contacts, conversations and viewings,
  all listings, their own listings editable when allowed) and marketing (website, campaigns,
  media). Enforced on the server for every admin page (by address), action (by area), export,
  the admin assistant and MCP (owners and managers only). An agent's login links to their agent
  profile ("Invite to sign in" in Setup -> Agents); agents and marketing start at their inbox or
  the website instead of the dashboard, and see only their menu. Settings: agents can see all
  leads (off), agents can edit their own listings (on), and which roles must use two-step
  verification. Push notifications reach agents for their own leads only. Existing admins are
  owners (migration 0023 adds the columns; nothing removed).
- First-run setup checklist on the dashboard: agency details, market, languages, branding,
  contact and hours, modules, agents, listings, integrations, assistant and follow-ups, legal
  pages and two-step verification, ticked from the data, each linking to its screen; steps can be
  skipped and come back, and the list can be closed.
- Handover guides in `docs/`: INSTALL (own accounts, every env var, WhatsApp, email domain, Google,
  AI, cron), ADMIN_GUIDE, ARCHITECTURE, OPERATIONS (backups, updates, logs, failing integrations,
  AI spend), HANDOVER_CHECKLIST and CUSTOMIZING (settings, modules, tokens, client code, staying
  upgradable).
- Agents on their phones: the inbox shows the list or the open conversation with a way back,
  the lead page puts the reply box and timeline first, and the viewings calendar is a list per
  day under 1024 px. The admin installs as an app (manifest with the agency's name, icon and
  colours; offline page). Web push (with `WEB_PUSH_PUBLIC_KEY`/`WEB_PUSH_PRIVATE_KEY`): each admin
  turns it on per device on their profile and chooses new lead, a lead replied, viewing booked,
  viewing cancelled or moved. Email and WhatsApp alerts are unchanged.
- Automatic follow-ups (Settings -> Leads): up to five steps after a lead goes quiet (1, 3 and 7
  days by default), on WhatsApp (an approved template outside the 24-hour window) or email, with
  three new message templates (checking in, homes that match, last message). The sequence stops
  when the lead replies, a person writes, the stage moves to Viewing, Offer, Won or Lost, a viewing
  is booked, the lead opts out (WhatsApp STOP or the email link) or consent is required and
  missing. Nothing is sent between 21:00 and 09:00. Each step is sent once and shows on the lead's
  timeline; the leads list has an "In a follow-up sequence" filter and the AI impact card counts
  leads followed up, replies and viewings after a follow-up. On in the demo.
- Settings -> Modules: switch off-plan and projects, rentals, blog, area guides and price trends,
  campaigns, compare, the mortgage calculator, the ROI simulator and registered accounts on or
  off. A module that is off leaves the admin menu (its pages 404), its public pages 404, menu
  links, the sitemap, search choices, property page blocks, buttons and the assistants' tools
  drop it, and its scheduled tasks pause. Data is kept; switching it back on restores it.
- Delivery kit: `pnpm setup:fresh [--admin-email …]` installs an agency with no demo data
  (migrations, pipeline stages, first admin), `pnpm demo:remove --yes` strips the demo data and
  `@demo.propel` logins from a copy, and a health check (Settings -> System, or `pnpm health`)
  checks the environment, database, file storage, scheduler, integrations, AI provider and email.
- Market presets (Settings -> Market -> "Start from a market"): UAE, Saudi Arabia, UK, US,
  Pakistan and Generic fill currency, units, rent habits, the permit field, phone format, map,
  mortgage defaults, date format, first day of the week, time zone and viewing days in one go;
  everything stays editable. Template previews and admin examples no longer assume Dubai.
- "What the AI did for you" on the dashboard and in the weekly report email: leads outside office
  hours and how many the AI answered, the median first reply of the AI and of the team, viewings
  the AI booked, hand-overs, the languages it replied in, and (once follow-ups exist) leads
  re-engaged. Real data only; a number that cannot be worked out says "Not enough data yet".
- White label (Settings -> General): the product name used in the admin, on the 2FA and
  sign-in screens, in authenticator apps and on report exports, and the website footer's
  "Powered by" line (shown or hidden, its words and link). Defaults keep "Propel".
- Demo data that shows Propel running well: chat and WhatsApp leads answered by the assistant in
  seconds (a third of them in the evening or early morning), the team answering the rest within
  minutes, one or two leads still waiting, Instagram ad leads, six conversations in English,
  Arabic, Russian, Hindi, Urdu and Chinese ending in four AI-booked viewings this week and next or
  a hand-over the team answered, AI answers linked to questions with their tools, and 30 days of
  AI usage. Seeded viewings and past tours fall on the agency's working days.
- `/demo` (DEMO_MODE only): what Propel is in three lines, "Open the admin demo" (one click,
  read-only, no password), "Try the AI assistant", and what an agency gets. The demo viewer
  gets a five-step tour of the admin (dashboard, inbox, leads, viewings calendar, AI report)
  that can be closed.
- Read-only demo, closed for real: the demo viewer is refused unless `DEMO_MODE=true`, needs no
  two-step verification, cannot export leads or newsletter subscribers, cannot change the
  shared account (password, email, name, 2FA, sessions) or the customer area, and the admin
  assistant only answers questions for it. `POST /api/auth/demo/sign-in` (DEMO_MODE only, 10 a
  minute) signs a visitor in as `viewer@demo.propel` with no password; the viewer is created on
  first use without one.

- Project scaffold: Next.js 16 (App Router, Cache Components), TypeScript strict, Tailwind CSS v4, ESLint + Prettier.
- Database: Drizzle schema and migrations; local PostgreSQL 18 (PGlite) with PostGIS, pgvector, pg_trgm, unaccent.
- Settings for all 12 groups with a cached loader; encrypted integration secrets; append-only audit log.
- Design tokens from Branding settings, shadcn/ui, i18n dictionaries, site/account/admin shells.
- Authentication: customer sign-up with email verification, password reset, admin 2FA, login lockout, setup command.
- Background jobs with retries and dead-lettering; rate limits; health check.
- Admin UI kit (fields, side panels, confirm dialogs, sortable lists, URL-driven data table).
- Setup: locations tree with map pin and boundary drawing, property types, facilities, badges, POI types, places (with Google import), developers (merge), agent profiles; slug changes create 301 redirects.
- Media library on R2 (local disk in development): signed uploads, processing job (lossless metadata strip, HEIC conversion in the browser, dimensions, placeholder colour), folders, alt text, crops, usage, replace, safe delete, resized variants; media picker.
- Settings screens for all 12 groups, including the branding editor with live preview and contrast check, pipeline stages, and integrations with encrypted keys and connection tests.
- Admin users (invite, deactivate, reset two-step verification, API tokens), audit log viewer, System page (jobs, scheduled tasks, integration status, retry).
- Listings: property list (filters, saved views, bulk actions, quick actions), property editor (all sections, autosave, publish rules, completeness score), payment plan builder and templates, rich text descriptions, price history and automatic badges, nearby places with travel times (Google Routes or straight-line), CSV import (mapping, validation preview, photo downloads) and export.
- Projects: list, editor with unit types and payment plan, nearby places, and draft listings from unit types.
- Public site: search pages (/buy, /rent, /off-plan and area landings) with filters in the URL, list and map (price pins, clusters, draw an area), autocomplete and phone layouts; property pages with gallery, payment plan, nearby places, mortgage estimate, similar homes and forms; project, developer and agent pages; currency switcher, cookie banner, helpful 404; home page from sections; Haven & Dune demo seed.
- CRM core: visitor attribution (first and last touch, journey with consent), lead pipeline for every source (dedupe, assignment, timeline, notifications, auto-reply, score with reasons, response timer), editable message templates; listing forms create leads.
- Website: page builder with every section type, templates, revisions, scheduling and preview links; blog, area guides, testimonials and FAQs; menus, footer and announcement bar; sitemap, robots, structured data, title patterns, redirects manager, 404 monitor and SEO report.
- CRM: leads list and board, lead page, shortlists, contacts and merges, manual entry and CSV import; inbox with WhatsApp, email, portals, social lead forms and website chat; campaign links with QR codes; viewings booked online with reminders, invites and a private link to move or cancel.
- Viewings admin calendar with Google Calendar sync, days off, and tours on project pages; message templates editor; page forms as leads; newsletter with double opt-in; campaign report.
- Saved-search and saved-home alerts: instant, daily and weekly, price drops and status changes, with one-click unsubscribe.
- Redirects now answer with a real 301 from the middleware, and unknown addresses with a real 404.
- Customer area: save and compare homes, save searches, a sign-in prompt that finishes a guest's save, and `/account` (saved homes and shareable lists, searches, tours, inquiries, chats, compare, profile, notifications, data download and account deletion); 3 demo customers.
- Tools: mortgage calculator and rental return simulator pages (shareable, prefilled from a listing), a mortgage pre-approval form, a branded 4-page PDF brochure for listings and projects (optionally behind an email), and a side-by-side compare page.
- Owners: `/valuation` with an estimate from comparable own listings, `/list-your-property` with photos, owner requests on the lead page with a one-click draft listing; monthly price trends on area and property pages.
- Reports: Admin -> Reports with charts and CSV/PDF export, dashboard KPIs for a period, suggestion cards worked out from the data, and a weekly report email in the agency time zone.
- AI layer: one service for Anthropic and a test provider with prompts, budgets and a usage log; embeddings and hybrid search; lead scoring with rules as the fallback; the website chat and the WhatsApp agent answering from the agency's own listings, with listing cards and "Talk to a person"; a summary, requirements and score at the end of each chat.
- Admin assistant in the top bar: reads anything, and changes things only after you confirm a preview card; the same tools through an MCP server at `/api/mcp` with per-admin tokens.
- Writing helpers: listing descriptions, titles, SEO titles and descriptions (listings, posts, area guides, projects and pages), alt text, and blog and listing drafts from pasted notes.
- Weekly chat topics: the week's visitor questions grouped into topics (contact details removed first), shown to the assistant and as a "Blog idea" card on the dashboard.
- Share cards (Open Graph images) for listings, projects, area guides and posts; a commute time filter to the agency's chosen places.
- Security headers and a CSP (with a report-only switch), structured logs; System page: overdue and stuck jobs, late scheduled tasks and the release tag.
- A US-style demo preset (Maple & Main Realty) next to Haven & Dune, with seed data that follows the market settings.
- README screenshots, refreshed with `SCREENSHOTS=1` and Playwright.
- AI providers: xAI (Grok) and Google (Gemini) next to Anthropic, and a backup provider that answers when the main one fails.
- Daily summary email to admins, an email and an admin banner when an integration stops working, and a monthly reminder to check exchange rates.
- Nightly data retention: old guest chats, people whose leads were lost long ago, and visitor events after 180 days.
- Data download as a PDF too; emails when an account is deleted and when its data is downloaded.
- Page builder: a Tools section and an AI assistant teaser whose questions open the chat; "Hide the chat button on this page".
- Newsletter signup under blog posts; payment schedule PDF on listing and project pages.
- Listing descriptions: "Improve" and "Shorten" next to "Write with AI".
- Inbox: flag a bad assistant answer; the AI report shows answers, the share backed by a lookup and the flagged ones.
- Google Meet links for video viewings, from the agent's calendar event.
- Every server error is logged with the release tag, route and request id.

### Performance

- The map stylesheet loads with the map, page builder forms check input without Zod in the browser, and dialogs, the phone menu and the header menus load their code the first time they open.
- Public pages no longer send their page data twice: a listing page's HTML is about a third smaller (47.7 KB to 30.9 KB compressed). Admin keeps one shared prefetch per screen.

### Fixed

- Website assistant: dashes models put inside words (U+2010-U+2013, e.g. "HD‑1396") become "-" in
  saved and streamed answers, so references and booking links work; web addresses in chat show as
  links ("Manage your booking", "Open link") instead of long raw text. Cards under an answer follow
  the purpose the visitor asked for and the latest search (no rentals under a buy request).
- Admin sessions end after the set hours unused (refreshed hourly while in use), not after the set
  hours since signing in.
- The nightly demo reset can write media with a Cloudflare API token (no S3 keys), removes the
  previous demo's files so the bucket does not grow, and has an hour to finish.
- Viewing booking by the assistant: free times come day by day with the reason a day has none
  (closed, holiday, too soon, fully booked, past the booking window), nearest to the visitor's
  preferred time, and the same weekday a week later when the day asked is over. The assistant
  sees the real viewing hours, asks which Saturday when "Saturday" is today, and says a viewing
  is booked only after it is. A reply claiming a booking that was not made goes to the team.
- Viewing confirmations, changes and reminders also go to the visitor on WhatsApp when it is on,
  and the team's WhatsApp viewing alerts and the reminder email/WhatsApp switches now work.
- A deal value above three times the agency's most expensive listing asks to be checked before
  it is saved (a typed 100,000,000,000 had reached the agents report).
- The admin assistant reads report money as shown on the page, not in cents.
- The demo presets set viewing hours that match their opening hours.
- Admin settings, the dashboard, lead, contact and media pages no longer run off the side of a
  narrow phone screen (the settings tabs widened the page by about 1,000 px at 450 px).
- Settings -> Legal and privacy lists the published pages again (privacy, terms, cookies, how we
  verify) and shows the pages already chosen.
- No CSP violation report from the form checks on sign-in and other pages.
- The home page search card no longer squeezes the area field in narrow columns.
- A listing's address line names each place once ("Dubai Marina, Dubai", not "Dubai Marina, Dubai Marina, ...").
- Lighthouse accessibility 100 and SEO 100 on the home, search and listing pages on a phone.

- Blog and page rich text saved from the editor no longer fails validation ("Invalid input").
- The 404 monitor counts visits at request time instead of breaking prerendering.
- Website chat and the admin inbox no longer crash in browsers where scrolling returns a promise.
- Tour booking fits its dialog when there are many days to choose from.
- A shortlist's opens are counted once per visit in a browser (not twice, and not by link previews).

### Changed

- Documentation moved to `docs/` (specification in `docs/spec/`, build progress in `docs/PROGRESS.md`); new README, contributing guide, security policy, pull request template and licence.
