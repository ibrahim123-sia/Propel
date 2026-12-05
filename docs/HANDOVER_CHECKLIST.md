# Handover checklist

Tick everything before handing Propel to the agency, and again at the end of the maintenance
month.

## Accounts in the agency's name

- [ ] Hosting (Vercel team or server) owned by the agency, billing on their card.
- [ ] Database (Neon project) owned by the agency.
- [ ] File storage (R2 / S3 bucket and its API token) owned by the agency.
- [ ] Domain and DNS in the agency's registrar account.
- [ ] Email mailbox and its app password belong to the agency.
- [ ] Meta Business, WhatsApp number and system-user token belong to the agency.
- [ ] Google Cloud project (Maps keys, OAuth client) owned by the agency.
- [ ] AI provider account and keys belong to the agency.
- [ ] Code repository (or the agency's copy) is in the agency's organisation.

## Working

- [ ] Settings → System → health check: every line OK.
- [ ] A test lead from the website form arrives, is answered and alerts the right agent.
- [ ] The website assistant answers and books a test viewing; the calendar shows it.
- [ ] WhatsApp: a test message in and a reply out; templates approved and mapped.
- [ ] Emails arrive (not in spam): confirmation, password reset.
- [ ] The scheduler ran in the last day (health check).
- [ ] Policy pages chosen in Settings → Legal and privacy.
- [ ] `DEMO_MODE` is not set; no `@demo.propel` users (`pnpm demo:remove --yes` if a demo copy was used).

## Security

- [ ] Two-step verification is required (Settings → Security) and every admin has set it up.
- [ ] Our admin accounts are removed or deactivated after the maintenance month.
- [ ] Our access to hosting, database, storage, Meta and Google is removed after the maintenance month.
- [ ] Secrets rotated if we ever saw them: `INTERNAL_JOB_SECRET`, integration keys (re-save in Settings).
- [ ] `SECRETS_ENCRYPTION_KEY` and `BETTER_AUTH_SECRET` stored in the agency's password manager.

## Backups

- [ ] Database point-in-time history on; a nightly dump job set up.
- [ ] A restore was tested on a staging copy.
- [ ] File storage versioning or a weekly copy is on.

## Hand over

- [ ] `INSTALL.md`, `ADMIN_GUIDE.md`, `OPERATIONS.md` shared with the agency's team.
- [ ] Agreed scope delivered; anything outside it written down as a quote.
