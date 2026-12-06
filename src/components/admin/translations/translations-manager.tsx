"use client";

import { LanguagesIcon, SparklesIcon } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { cn } from "cn";
import { EmptyState } from "@/components/admin/empty-state";
import { TextInputField, TextareaField } from "@/components/admin/fields";
import { Button } from "@/components/ui/button";
import {
  aiTranslate,
  loadTranslationItem,
  saveTranslation,
  searchTranslationItems,
} from "@/features/translations/actions";
import type { TranslationItem } from "@/features/translations/admin";
import {
  translatable,
  translatableTypes,
  type TranslatableType,
  type TranslationValues,
} from "@/features/translations/registry";
import { localeEnglishNames, localeNames, type SiteLocale } from "@/lib/i18n/locales";
import { useAction } from "@/lib/use-action";

type Saved = Record<string, { values: TranslationValues; aiFields: string[] }>;

/**
 * Website -> Translations (Phase 3.4): pick a listing, post, guide, FAQ, menu or page, then
 * write each language next to the English. "Translate with AI" fills a draft to review; Save
 * keeps it. An empty field shows the English on the site.
 */
export function TranslationsManager({
  languages,
  readOnly,
}: {
  languages: SiteLocale[];
  readOnly?: boolean;
}) {
  const [type, setType] = useState<TranslatableType>("property");
  const [q, setQ] = useState("");
  const [items, setItems] = useState<TranslationItem[]>([]);
  const [selected, setSelected] = useState<TranslationItem | null>(null);
  const [english, setEnglish] = useState<TranslationValues | null>(null);
  const [locale, setLocale] = useState<SiteLocale | null>(languages[0] ?? null);
  const [drafts, setDrafts] = useState<Saved>({});

  const search = useAction(searchTranslationItems, { onSuccess: (d) => setItems(d.items) });
  const load = useAction(loadTranslationItem, {
    onSuccess: (d) => {
      setEnglish(d.english);
      setDrafts(d.saved);
    },
  });
  const save = useAction(saveTranslation, { success: "Translation saved" });
  const translate = useAction(aiTranslate, {
    success: "Draft ready. Check it, then save.",
  });

  const runSearch = search.run;
  useEffect(() => {
    const t = setTimeout(() => void runSearch({ type, q }), 250);
    return () => clearTimeout(t);
  }, [type, q, runSearch]);

  const pick = useCallback(
    (item: TranslationItem) => {
      setSelected(item);
      setEnglish(null);
      void load.run({ type, id: item.id });
    },
    [load, type],
  );

  if (languages.length === 0)
    return (
      <EmptyState
        icon={<LanguagesIcon className="size-5" aria-hidden />}
        title="No other website languages yet"
        description="Turn on a language in Settings -> General -> Website languages, then translate your content here."
      />
    );

  const current = locale ? (drafts[locale] ?? { values: {}, aiFields: [] }) : null;
  const setValue = (field: string, value: TranslationValues[string]) => {
    if (!locale) return;
    setDrafts((d) => {
      const entry = d[locale] ?? { values: {}, aiFields: [] };
      return {
        ...d,
        [locale]: {
          values: { ...entry.values, [field]: value },
          // A person edited it: no longer an untouched AI draft.
          aiFields: entry.aiFields.filter((f) => f !== field),
        },
      };
    });
  };

  const fields = translatable[type].fields;

  return (
    <div className="grid gap-6 lg:grid-cols-[320px_1fr]">
      <div className="flex flex-col gap-3">
        <div className="flex flex-wrap gap-1.5">
          {translatableTypes.map((t) => (
            <button
              key={t}
              type="button"
              onClick={() => {
                setType(t);
                setSelected(null);
                setEnglish(null);
              }}
              className={cn(
                "rounded-full border px-3 py-1 text-[13px] font-medium",
                t === type ? "border-ink bg-ink text-surface" : "border-border text-ink",
              )}
            >
              {translatable[t].label}
            </button>
          ))}
        </div>
        <TextInputField label="Search" value={q} onChange={setQ} placeholder="Title or reference" />
        <ul className="flex max-h-[60vh] flex-col overflow-y-auto rounded-card border border-border">
          {items.length === 0 && (
            <li className="p-4 text-[13px] text-text-muted">
              {search.pending ? "Searching…" : "Nothing found."}
            </li>
          )}
          {items.map((i) => (
            <li key={i.id}>
              <button
                type="button"
                onClick={() => pick(i)}
                className={cn(
                  "w-full border-b border-border px-3 py-2 text-start last:border-b-0 hover:bg-surface-muted",
                  selected?.id === i.id && "bg-surface-muted",
                )}
              >
                <span className="block truncate text-[14px] font-medium text-ink">{i.label}</span>
                {i.hint && <span className="block text-[12px] text-text-muted">{i.hint}</span>}
              </button>
            </li>
          ))}
        </ul>
      </div>

      <div className="min-w-0">
        {!selected ? (
          <p className="text-[14px] text-text-muted">Choose an item to translate.</p>
        ) : !english || !current || !locale ? (
          <p className="text-[14px] text-text-muted">Loading…</p>
        ) : (
          <div className="flex flex-col gap-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {languages.map((l) => (
                  <button
                    key={l}
                    type="button"
                    onClick={() => setLocale(l)}
                    className={cn(
                      "rounded-full border px-3 py-1 text-[13px] font-medium",
                      l === locale ? "border-ink bg-ink text-surface" : "border-border text-ink",
                    )}
                  >
                    {localeEnglishNames[l]} <span lang={l}>({localeNames[l]})</span>
                  </button>
                ))}
              </div>
              {!readOnly && (
                <div className="flex gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    disabled={translate.pending}
                    onClick={async () => {
                      const res = await translate.run({ type, id: selected.id, locale });
                      if (!res.ok) return;
                      setDrafts((d) => {
                        const entry = d[locale] ?? { values: {}, aiFields: [] };
                        return {
                          ...d,
                          [locale]: {
                            values: { ...entry.values, ...res.data.draft },
                            aiFields: [
                              ...new Set([...entry.aiFields, ...Object.keys(res.data.draft)]),
                            ],
                          },
                        };
                      });
                    }}
                  >
                    <SparklesIcon className="size-4" aria-hidden />
                    {translate.pending ? "Translating…" : "Translate with AI"}
                  </Button>
                  <Button
                    type="button"
                    disabled={save.pending}
                    onClick={() =>
                      void save.run({
                        type,
                        id: selected.id,
                        locale,
                        values: current.values,
                        aiFields: current.aiFields,
                      })
                    }
                  >
                    {save.pending ? "Saving…" : "Save"}
                  </Button>
                </div>
              )}
            </div>
            {current.aiFields.length > 0 && (
              <p className="rounded-card bg-surface-muted px-3 py-2 text-[13px] text-text-muted">
                AI drafted the marked fields. Read them before saving: names, prices and numbers
                should match the English.
              </p>
            )}

            {Object.entries(fields).map(([field, f]) => {
              const en = english[field];
              const value = current.values[field];
              const ai = current.aiFields.includes(field);
              const dir = locale === "ar" || locale === "ur" ? "rtl" : "ltr";
              if (f.kind === "map") {
                const source = (en && typeof en === "object" ? en : {}) as Record<string, string>;
                const map = (value && typeof value === "object" ? value : {}) as Record<
                  string,
                  string
                >;
                const keys = Object.keys(source);
                return (
                  <fieldset key={field} className="flex flex-col gap-2">
                    <legend className="mb-1 text-[14px] font-semibold text-ink">
                      {f.label} {ai && <AiMark />}
                    </legend>
                    {keys.length === 0 && (
                      <p className="text-[13px] text-text-muted">No texts to translate.</p>
                    )}
                    {keys.map((k) => (
                      <div key={k} className="grid gap-2 md:grid-cols-2">
                        <p className="rounded-button bg-surface-muted px-3 py-2 text-[13px] text-text">
                          {source[k]}
                        </p>
                        <input
                          dir={dir}
                          lang={locale}
                          aria-label={`${source[k]} in ${localeEnglishNames[locale]}`}
                          value={map[k] ?? ""}
                          disabled={readOnly}
                          onChange={(e) => setValue(field, { ...map, [k]: e.target.value })}
                          className="rounded-button border border-border bg-surface px-3 py-2 text-[14px]"
                        />
                      </div>
                    ))}
                  </fieldset>
                );
              }
              const text = typeof value === "string" ? value : "";
              const enText = typeof en === "string" ? en : "";
              return (
                <div key={field} className="grid gap-2 md:grid-cols-2">
                  <div className="flex flex-col gap-1.5">
                    <span className="text-[14px] font-semibold text-ink">{f.label} (English)</span>
                    <p className="max-h-60 overflow-y-auto rounded-button bg-surface-muted px-3 py-2 text-[13px] whitespace-pre-wrap text-text">
                      {enText || "—"}
                    </p>
                  </div>
                  <div dir={dir} lang={locale}>
                    {f.kind === "text" ? (
                      <TextInputField
                        label={
                          <>
                            {f.label} ({localeEnglishNames[locale]}) {ai && <AiMark />}
                          </>
                        }
                        value={text}
                        disabled={readOnly}
                        onChange={(v) => setValue(field, v)}
                      />
                    ) : (
                      <TextareaField
                        label={
                          <>
                            {f.label} ({localeEnglishNames[locale]}) {ai && <AiMark />}
                          </>
                        }
                        description={
                          f.kind === "html" ? "HTML: keep the tags as they are." : undefined
                        }
                        rows={f.kind === "html" ? 10 : 4}
                        value={text}
                        onChange={(v) => setValue(field, v)}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

function AiMark() {
  return (
    <span className="ms-1 rounded-full bg-accent/15 px-2 py-0.5 text-[11px] font-semibold text-ink">
      AI draft
    </span>
  );
}
