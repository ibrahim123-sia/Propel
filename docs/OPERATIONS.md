# Operations

## Backups and restore

- **Database**: Neon keeps point-in-time history (7 days on Free, up to 30 on paid plans). Also
  take a nightly dump to storage you control:
  `pg_dump --format=custom "$DATABASE_URL_DIRECT" > propel-$(date +%F).dump`.
  Restore into an empty database with `pg_restore --no-owner -d "$TARGET_URL" propel-….dump`.
- **Files**: the R2 bucket holds every photo and document; turn on R2 object versioning or copy
  the bucket weekly (`rclone sync`).
- **Keys**: keep `SECRETS_ENCRYPTION_KEY` and `BETTER_AUTH_SECRET` in a password manager. Without
  the encryption key the integration keys in Settings cannot be read.
- Test a restore every few months on a staging copy.

## Updating to a new version

1. `git fetch upstream && git merge upstream/main` in the agency's copy (see `CUSTOMIZING.md`).
2. `pnpm install`, `pnpm typecheck`, `pnpm test`.
3. Deploy (push or merge to the production branch). Check `CHANGELOG.md` for new settings or
   env vars.
4. Migrations run after the merge, never before: the `Migrate production` GitHub Action does it
   when the secret `PRODUCTION_DATABASE_URL` (direct host) is set; otherwise run `pnpm db:migrate`
   against the direct host right after the deploy. Every migration works with both the old and
   the new code (CI checks it), so the order does not break the site.
5. Run the health check.

## Logs

- Vercel: Project → Logs (runtime errors), or `vercel logs`. Failed sign-ins log `[auth] … code`.
- Settings → System: background jobs (failed and dead ones can be retried), scheduled tasks with
  their last run, integration status, AI spend this month.
- Settings → Audit log: every change an admin made.

## When an integration fails

A red bar names it on every admin page, and an alert email goes to the admins.

- **WhatsApp**: the token expired or was revoked (make a new system-user token), the number was
  disconnected, or a template was rejected (check Meta). Messages wait as failed jobs; retry them
  from Settings → System once fixed.
- **Email**: the app password was changed, or the provider blocked the login. "Test connection" in
  Settings → Integrations says which.
- **AI**: the provider is down or the key is out of credit; the backup provider takes over, and
  the website chat falls back to "our team will reply" if both fail.
- **Scheduler**: the health check shows when it last ran. On Vercel check Settings → Cron Jobs.

## AI spend

Settings → AI sets a monthly spend limit and a warning level: an email when spend reaches the
warning level and again at the limit, where AI features stop until the month ends or the limit
is raised. Settings → System shows the spend so far.
