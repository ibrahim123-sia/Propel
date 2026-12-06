/**
 * Clean-up for assistant text, shared by the server (before saving) and the chat (while it
 * streams). Models write U+2010-U+2013 dashes inside words ("HD‑1396", "2‑Zimmer"): the site
 * fonts have no glyph for them and a URL with one is broken, so inside a word they become "-".
 */
export function plainHyphens(text: string): string {
  return text.replace(/(?<=\S)[‐-–](?=\S)/g, "-").replace(/‑/g, "-");
}

export type TextPart = { text: string } | { url: string };

/** Text split around the web addresses in it, so they can be shown as links. */
export function linkParts(text: string): TextPart[] {
  const parts: TextPart[] = [];
  const re = /https?:\/\/[^\s<>"'`]+/g;
  let last = 0;
  for (const m of text.matchAll(re)) {
    // Sentence punctuation after an address is not part of it.
    const url = m[0].replace(/[.,;:!?)\]]+$/, "");
    const at = m.index!;
    if (at > last) parts.push({ text: text.slice(last, at) });
    parts.push({ url });
    last = at + url.length;
  }
  if (last < text.length) parts.push({ text: text.slice(last) });
  return parts;
}
