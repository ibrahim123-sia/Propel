/**
 * `pnpm db:check-migrations` — every new migration must be backward-compatible: production
 * migrates right after a merge while the previous code may still be serving (migrate.yml).
 * Add first (columns with a default or nullable, tables, indexes); drop, rename or retype only
 * in a later release once no deployed code uses the old shape, and mark that file with a line
 * `-- breaking-ok: <why the deployed code no longer needs it>`.
 */
import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";

/** Migrations up to this number were written before the rule. */
const BASELINE = 26;
const DIR = "src/db/migrations";

const rules: { pattern: RegExp; why: string }[] = [
  { pattern: /\bdrop\s+table\b/i, why: "drops a table" },
  { pattern: /\bdrop\s+column\b/i, why: "drops a column" },
  { pattern: /\brename\s+(column\s+)?\S+\s+to\b|\brename\s+to\b/i, why: "renames something" },
  { pattern: /\balter\s+column\s+\S+\s+(set\s+data\s+)?type\b/i, why: "changes a column type" },
  { pattern: /\bset\s+not\s+null\b/i, why: "makes a column required" },
  { pattern: /\bdrop\s+type\b/i, why: "drops a type" },
];

/** ADD COLUMN ... NOT NULL without DEFAULT: inserts from the old code would fail. */
const requiredWithoutDefault = (statement: string) =>
  /\badd\s+column\b/i.test(statement) &&
  /\bnot\s+null\b/i.test(statement) &&
  !/\bdefault\b/i.test(statement) &&
  !/\bgenerated\b/i.test(statement);

const problems: string[] = [];
for (const file of readdirSync(DIR)
  .filter((f) => f.endsWith(".sql"))
  .sort()) {
  const number = Number(file.slice(0, 4));
  if (!Number.isFinite(number) || number <= BASELINE) continue;
  const sql = readFileSync(join(DIR, file), "utf8");
  if (/^--\s*breaking-ok:\s*\S/m.test(sql)) continue;
  const statements = sql
    .split(/--> statement-breakpoint|;\s*\n/)
    .map((s) => s.replace(/^\s*--.*$/gm, "").trim())
    .filter(Boolean);
  for (const statement of statements) {
    const line = statement.split("\n")[0]!.slice(0, 100);
    for (const rule of rules)
      if (rule.pattern.test(statement)) problems.push(`${file}: ${rule.why}: ${line}`);
    if (requiredWithoutDefault(statement))
      problems.push(`${file}: adds a required column without a default: ${line}`);
  }
}

if (problems.length) {
  console.error("[migrations] not backward-compatible:\n  " + problems.join("\n  "));
  console.error(
    "Add first and remove in a later release. If the deployed code no longer uses it, add\n" +
      "`-- breaking-ok: <reason>` to the migration.",
  );
  process.exit(1);
}
console.log("[migrations] all new migrations are backward-compatible");
