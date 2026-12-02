/**
 * A language code as the admin reads it: "ar" -> "Arabic", "ur-Latn" -> "Urdu (Latin)", so
 * the agent knows which language to call back in. Unknown codes are shown as they are.
 */
export function languageName(code: string | null | undefined): string | null {
  if (!code) return null;
  try {
    return new Intl.DisplayNames(["en"], { type: "language" }).of(code) ?? code;
  } catch {
    return code;
  }
}
