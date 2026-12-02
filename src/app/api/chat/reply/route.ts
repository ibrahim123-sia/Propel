import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { getDb } from "@/db/client";
import { currentAgencyId } from "@/db/schema/_common";
import { messages, visitors } from "@/db/schema/crm";
import { replyInConversation } from "@/features/ai/assistant/customer";
import type { RunEvent } from "@/features/ai/runner";
import { parseVisitorCookie, VISITOR_COOKIE } from "@/features/attribution/visitor-cookie";
import { visitorChat } from "@/features/chat/store";
import { chatLocales } from "@/lib/i18n/chat";
import { afterResponse } from "@/lib/after-response";

/**
 * The assistant's answer to the visitor's message, streamed as it is written (one JSON object
 * per line): `{"type":"status","tool":"search_listings"}` while a tool runs, `{"type":"text",
 * "text":"..."}` for each piece of the answer, `{"type":"reset"}` when the model drops what it
 * wrote to call a tool, and `{"type":"done"}` once the answer is saved (the window's next poll
 * then shows it with its cards). The work also runs to the end when the visitor goes away; the
 * job queued with the message is the fallback when this route never runs.
 */

export const maxDuration = 120;

const bodySchema = z.object({
  messageId: z.uuid(),
  page: z.string().max(500).nullable().optional(),
  /** The widget's language, for the notices written into the chat. */
  lang: z.enum(chatLocales).nullable().optional(),
});

type Line =
  | { type: "status"; tool: string }
  | { type: "text"; text: string }
  | { type: "reset" }
  | { type: "done"; status: string };

export async function POST(request: Request): Promise<Response> {
  const parsed = bodySchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "invalid body" }, { status: 400 });
  const raw = (request.headers.get("cookie") ?? "")
    .split(";")
    .map((c) => c.trim().split("="))
    .find(([k]) => k === VISITOR_COOKIE)?.[1];
  const visitor = parseVisitorCookie(raw ? decodeURIComponent(raw) : null);
  if (!visitor) return Response.json({ error: "no chat" }, { status: 404 });

  const db = await getDb();
  const [row] = await db
    .select({ id: visitors.id })
    .from(visitors)
    .where(and(eq(visitors.agencyId, currentAgencyId()), eq(visitors.visitorKey, visitor.key)));
  const conv = row ? await visitorChat(db, row.id) : null;
  if (!conv) return Response.json({ error: "no chat" }, { status: 404 });
  // Only the visitor's own message in their open chat.
  const [message] = await db
    .select({ id: messages.id })
    .from(messages)
    .where(
      and(
        eq(messages.id, parsed.data.messageId),
        eq(messages.conversationId, conv.id),
        eq(messages.direction, "in"),
      ),
    );
  if (!message) return Response.json({ error: "no message" }, { status: 404 });

  const encoder = new TextEncoder();
  let send: (line: Line) => void = () => undefined;
  let close = () => undefined as void;
  const body = new ReadableStream<Uint8Array>({
    start(controller) {
      let open = true;
      send = (line) => {
        if (!open) return;
        try {
          controller.enqueue(encoder.encode(`${JSON.stringify(line)}\n`));
        } catch {
          open = false; // the visitor left; the answer is still written and saved
        }
      };
      close = () => {
        if (!open) return;
        open = false;
        try {
          controller.close();
        } catch {
          // already closed
        }
      };
    },
    cancel() {
      send = () => undefined;
    },
  });

  const onEvent = (event: RunEvent) => {
    if (event.type === "text") send({ type: "text", text: event.text });
    else if (event.type === "retry") send({ type: "reset" });
    else if (event.type === "tool_use_start") {
      send({ type: "reset" });
      send({ type: "status", tool: event.name });
    }
  };
  const work = replyInConversation(db, {
    conversationId: conv.id,
    page: { path: parsed.data.page ?? null },
    lang: parsed.data.lang ?? null,
    onEvent,
  })
    .then((outcome) => send({ type: "done", status: outcome.status }))
    .catch((err: unknown) => {
      console.error("[chat] streamed reply failed:", (err as Error).message);
      send({ type: "done", status: "error" });
    })
    .finally(() => close());
  // Finish (and save) the answer even if the visitor closes the page mid-stream.
  await afterResponse(() => work);

  return new Response(body, {
    headers: {
      "content-type": "application/x-ndjson; charset=utf-8",
      "cache-control": "no-store",
      "x-accel-buffering": "no",
    },
  });
}
