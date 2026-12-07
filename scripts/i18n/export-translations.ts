import "../lib/env";
import { writeFileSync } from "node:fs";
import { closeDb, getDb } from "../../src/db/client";
import { exportTranslations } from "../../src/features/translations/bundle";

/** `pnpm translations:export <code> <file>`: saved translations to a file (see translate:content). */
const [locale, file] = process.argv.slice(2);
if (!locale || !file) {
  console.error("Usage: pnpm translations:export <code> <file>");
  process.exit(1);
}
try {
  const bundle = await exportTranslations(await getDb(), locale);
  writeFileSync(file, `${JSON.stringify(bundle, null, 1)}\n`);
  console.log(`[translations] ${bundle.items.length} items written to ${file}`);
} finally {
  await closeDb();
}
