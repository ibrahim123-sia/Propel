# Customizing Propel for an agency

Each sale shapes Propel to one agency. Do it in this order, and keep the core untouched, so the
agency's copy can still take updates.

## 1. Settings first

Most requests need no code: Settings → General (name, logos, white label), Market (start from a
preset: UAE, Saudi Arabia, UK, US, Pakistan, Generic), Contact, Leads and CRM (follow-ups),
Viewings (hours), AI (what the assistants may do), Notifications, Message templates (every
email and WhatsApp wording), Legal and privacy, Security.

## 2. Then modules

Settings → Modules switches whole features off: off-plan and projects, rentals, blog, area
guides and price trends, campaigns, compare, mortgage calculator, ROI simulator, registered
accounts. A module that is off disappears from the admin, the website, menus, the sitemap,
search and the assistants; its data stays.

To add a module, add it to `src/features/modules/registry.ts` (its public paths, admin paths
and assistant tools) and put a `layout.tsx` with `requireModule("…")` on its route folders.

## 3. Then theme tokens

Settings → Branding sets colours, fonts and corners for the public site (with a contrast check);
they become CSS variables (`src/app/globals.css` reads them). Prefer tokens over new CSS. The
admin keeps its neutral theme.

## 4. Then client code, in one place

When an agency needs something no setting covers, put it in a clearly separated place and keep
it small:

- **Page builder sections** for one-off public content (Website → Pages) before writing code.
- **A client folder**: `src/clients/<agency>/` for that agency's own components, adapters (for
  example a portal feed or a CRM sync) and prompts. Import it from one small hook point rather
  than editing core files across the codebase.
- **Feature flags through settings**: a new behaviour behind a setting with a default that keeps
  today's behaviour, so the change can go back into the core for everyone.
- **Message templates and prompts**: wording changes go in Settings → Message templates and
  Settings → AI rules, not in code.

## 5. Keep the copy upgradable

```bash
# once, in the agency's copy
git remote add upstream <core repository>
# each update
git fetch upstream
git checkout main && git merge upstream/main     # resolve conflicts in src/clients/ only, ideally
pnpm install && pnpm typecheck && pnpm test && pnpm db:migrate
```

Rules that keep merges easy: never reformat or move core files; add, do not edit, where you can;
keep client changes in `src/clients/<agency>/` and settings; write each core improvement as a
pull request to the core repository so the next agency gets it too.
