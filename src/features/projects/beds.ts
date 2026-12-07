/** Project unit sizes in words (client-safe: the translation tools use it too). */

/** "Studio to 3 beds", "2 to 4 beds", "3 beds". */
export function bedsRange(beds: Array<number | null>): string | null {
  const known = [...new Set(beds.filter((b): b is number => b !== null))].sort((a, b) => a - b);
  if (known.length === 0) return null;
  const text = (b: number) => (b === 0 ? "Studio" : String(b));
  const lo = known[0]!;
  const hi = known.at(-1)!;
  if (lo === hi) return lo === 0 ? "Studios" : `${hi} ${hi === 1 ? "bed" : "beds"}`;
  return `${text(lo)} to ${hi} beds`;
}
