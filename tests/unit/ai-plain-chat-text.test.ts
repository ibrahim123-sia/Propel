import { describe, expect, it } from "vitest";
import { plainChatText } from "@/features/ai/assistant/customer";

describe("assistant answers in the chat", () => {
  it("lose Markdown marks the chat would show as they are", () => {
    // What the live assistant wrote on 2026-11-30 despite the prompt.
    expect(
      plainChatText(
        "Here’s what the four matches look like:\n\n- **HD‑1396 – Marina Gate** – ready, AED 2,450,000\n- **HD‑1456** – ready\n\n\n## Next\nWhen would you like to move in?",
      ),
    ).toBe(
      "Here’s what the four matches look like:\n\n• HD‑1396 – Marina Gate – ready, AED 2,450,000\n• HD‑1456 – ready\n\nNext\nWhen would you like to move in?",
    );
  });

  it("leave plain text, prices and hyphenated words alone", () => {
    const text =
      "Two-bed in Marina Gate, AED 2,450,000 - ready now. When would you like to move in?";
    expect(plainChatText(text)).toBe(text);
  });
});
