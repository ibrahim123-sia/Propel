# Admin guide

For the agency team. Sign in at `/sign-in`; admins land on the dashboard.

## Every day

- **Dashboard**: new leads, how fast they were answered, deals, unanswered leads (click to see
  them), the AI suggestions on the right, and **What the AI did for you** (leads it answered out
  of hours, its reply time against the team's, viewings it booked, hand-overs, follow-ups).
- **Inbox**: website chat, WhatsApp and email in one list. The assistant answers on its own; a
  conversation it hands over shows as _Needs a person_. **Take over** to reply yourself, **Hand
  back** to let the assistant continue. _Approvals_ holds drafts the assistant wants checked.
  Outside WhatsApp's 24-hour window you can only send an approved template.
- **Leads**: the pipeline as a list or a board. Open a lead for its score and the reasons, where
  it came from, every message and visit, matching homes, viewings and tasks. Moving a lead to
  _Won_ asks for the deal value (an unusually large value asks to be checked).
- **Viewings**: the calendar (a list per day on a phone). Viewings booked by the assistant are
  marked. Click one to confirm, move, cancel or mark it done (the visitor gets a feedback request).

## Follow-ups

Settings → Leads → **Automatic follow-ups**: when a lead goes quiet, Propel writes to them after
the days you set (WhatsApp, else email). It stops by itself when they reply, when someone writes
to them, when the lead reaches Viewing/Offer/Won/Lost, when a viewing is booked or when they
reply STOP. Nothing goes out between 21:00 and 09:00. Leads → filter _In a follow-up sequence_
shows who is in one; each step is on the lead's timeline.

## Listings and the website

- **Properties**: add a listing (or paste an ad and let the AI draft it), photos, price, permit
  number, verification date. Import many from a CSV.
- **Projects** (off-plan): units, payment plans, developers.
- **Website**: pages (page builder), blog, area guides, testimonials, FAQs, menus, SEO and
  redirects. Changes go live when you save or publish.
- **Other languages**: turn them on in Settings -> General -> Website languages. Arabic,
  German, Russian and Hindi are offered (their buttons and labels are fully translated;
  Arabic reads right to left); each language lives at its own address (/ar/..., /de/...).
  Translate your listings, projects, posts, guides, FAQs, menus and pages in Website ->
  Translations ("Translate with AI" drafts, you check and save). "Names" there holds the short
  texts used everywhere: area names, property types, facilities, badges and the like. Anything
  not translated shows in English. Customer emails go out in the customer's language.
- **Listing feeds** (Setup -> Listing feeds): import from Property Finder or Bayut, or any
  XML, JSON or CSV export with a field mapping. Do a dry run first: it lists what would be
  created, updated or skipped and why. Feeds with an address sync every day; listings that
  leave the feed go off-market (never deleted). The same page gives the export addresses
  portals pull your live listings from.

## Settings, once

- **General**: name, logos, time zone, white label (product name, "Powered by" line).
- **Market**: start from a market preset, then adjust currency, units, permit field, phone format.
- **Modules**: switch off what the agency does not do (rentals, off-plan, blog…). Nothing is
  deleted; switching back on restores it.
- **Contact**, **Leads and CRM**, **Viewings** (hours, notice, reminders), **Notifications**,
  **Message templates**, **Legal and privacy** (choose the policy pages), **Security** (two-step
  verification for every admin).
- **Your phone**: user menu → _Notifications on this device_ to get push notifications.

## When something is wrong

A red bar on every page names an integration that stopped working. Settings → System runs the
health check, lists background jobs (retry failed ones) and scheduled tasks, and shows AI spend.
