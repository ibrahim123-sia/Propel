import { z } from "zod";
import { runCron } from "@/jobs/cron";
import { isInternalRequest, unauthorized } from "@/lib/internal-auth";

const bodySchema = z.object({ scheduledTime: z.number().int().positive().optional() }).strict();

/** Up to 5 minutes: the once-a-day run below does the whole day's tasks in one go. */
export const maxDuration = 300;

/** Called every minute by the Worker's cron trigger (and by `pnpm dev:cron` locally). */
export async function POST(request: Request): Promise<Response> {
  if (!isInternalRequest(request)) return unauthorized();
  const parsed = bodySchema.safeParse(await request.json().catch(() => ({})));
  if (!parsed.success) return Response.json({ error: "invalid body" }, { status: 400 });
  const results = await runCron(new Date(parsed.data.scheduledTime ?? Date.now()));
  return Response.json({ results });
}

/**
 * Vercel Cron (vercel.json): a GET with `Authorization: Bearer $CRON_SECRET`, where CRON_SECRET
 * holds the same value as INTERNAL_JOB_SECRET. Hobby triggers once a day, so this runs every
 * task that falls on today once.
 */
export async function GET(request: Request): Promise<Response> {
  if (!isInternalRequest(request)) return unauthorized();
  const results = await runCron(new Date(), undefined, { daily: true });
  return Response.json({ results });
}
