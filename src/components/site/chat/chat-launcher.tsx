"use client";

import { MessageCircleIcon } from "lucide-react";
import dynamic from "next/dynamic";
import { usePathname } from "@/components/i18n/navigation";
import { useEffect, useRef, useState } from "react";
import { cn } from "cn";
import { chatDir, chatText } from "@/lib/i18n/chat";
import {
  HIDE_CHAT_EVENT,
  OPEN_CHAT_EVENT,
  type HideChatDetail,
  type OpenChatDetail,
} from "./open-chat";
import { useChatLocale } from "./use-chat-locale";

// The panel's code loads only when someone opens the chat (no cost on first paint).
const ChatPanel = dynamic(() => import("./chat-panel").then((m) => m.ChatPanel), { ssr: false });

/**
 * The chat button on every site page (09 §1 #3); shown only when Settings turns it on.
 * Other parts of the page open it with a question (`openChat`), and a page can hide the
 * button (`HideChat`).
 */
export function ChatLauncher(props: {
  title: string;
  greeting: string;
  askContactFirst: boolean;
  humanButton: "always" | "after_3";
}) {
  const [open, setOpen] = useState<{ prompt: string } | null>(null);
  const [hidden, setHidden] = useState(false);
  const button = useRef<HTMLButtonElement>(null);
  const wasOpen = useRef(false);
  const pathname = usePathname();
  /** A card marked `data-chat-avoid` (the hero search) is on screen: phones hide the button. */
  const [avoid, setAvoid] = useState(false);
  const [locale, setLocale] = useChatLocale();
  const t = chatText(locale);

  useEffect(() => {
    const targets = document.querySelectorAll("[data-chat-avoid]");
    if (!targets.length || typeof IntersectionObserver === "undefined") return;
    const visible = new Set<Element>();
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) {
        if (e.isIntersecting) visible.add(e.target);
        else visible.delete(e.target);
      }
      setAvoid(visible.size > 0);
    });
    targets.forEach((el) => io.observe(el));
    return () => {
      io.disconnect();
      setAvoid(false); // the next page may have no card
    };
  }, [pathname]);

  useEffect(() => {
    const onOpen = (e: Event) =>
      setOpen({ prompt: (e as CustomEvent<OpenChatDetail>).detail?.prompt ?? "" });
    const onHide = (e: Event) => setHidden((e as CustomEvent<HideChatDetail>).detail.hidden);
    window.addEventListener(OPEN_CHAT_EVENT, onOpen);
    window.addEventListener(HIDE_CHAT_EVENT, onHide);
    return () => {
      window.removeEventListener(OPEN_CHAT_EVENT, onOpen);
      window.removeEventListener(HIDE_CHAT_EVENT, onHide);
    };
  }, []);

  // Closing the chat puts the keyboard focus back on the button that opened it.
  useEffect(() => {
    if (open) wasOpen.current = true;
    else if (wasOpen.current) button.current?.focus();
  }, [open]);

  if (open)
    return (
      <ChatPanel
        // A new question from a chip starts the panel again with that question typed in.
        key={open.prompt}
        {...props}
        initialText={open.prompt}
        locale={locale}
        onLocaleChange={setLocale}
        onClose={() => setOpen(null)}
      />
    );
  if (hidden) return null;
  return (
    <button
      ref={button}
      type="button"
      onClick={() => setOpen({ prompt: "" })}
      aria-haspopup="dialog"
      aria-label={t.open}
      lang={locale}
      dir={chatDir(locale)}
      className={cn(
        "font-chat",
        // Phones: a round icon button; from 640px the labelled pill.
        "group fixed end-4 bottom-[calc(env(safe-area-inset-bottom)+5.5rem)] z-30 inline-flex size-14 items-center justify-center rounded-full bg-ink text-[14px] font-semibold text-surface shadow-[0_10px_30px_-8px_rgba(20,35,43,0.45)] transition-[transform,background-color,opacity,visibility] duration-150 hover:-translate-y-0.5 hover:bg-ink-soft motion-reduce:transition-none sm:h-12 sm:w-auto sm:justify-start sm:gap-2.5 sm:ps-1.5 sm:pe-5 lg:end-6 lg:bottom-6 print:hidden",
        avoid && "max-sm:invisible max-sm:translate-y-3 max-sm:opacity-0",
      )}
    >
      <span className="relative grid size-9 place-items-center rounded-full bg-surface/12">
        <MessageCircleIcon className="size-[18px]" aria-hidden />
        <span
          aria-hidden
          className="absolute end-0.5 top-0.5 size-2.5 rounded-full bg-success ring-2 ring-ink"
        />
      </span>
      <span className="hidden sm:inline">{t.open}</span>
    </button>
  );
}
