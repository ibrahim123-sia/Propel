"use client";

import { CopyIcon, PlusIcon, RssIcon } from "lucide-react";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { cn } from "cn";
import { ConfirmDialog } from "@/components/admin/confirm-dialog";
import { EmptyState } from "@/components/admin/empty-state";
import { SelectField, SwitchField, TextInputField } from "@/components/admin/fields";
import { FormSection } from "@/components/admin/page-header";
import { SidePanel } from "@/components/admin/side-panel";
import { Button } from "@/components/ui/button";
import type { FeedRunCounts, FeedRunLine } from "@/db/schema/feeds";
import {
  deleteFeed,
  feedRuns,
  inspectFeedFile,
  saveFeed,
  syncFeed,
} from "@/features/feeds/actions";
import { adapterLabels } from "@/features/feeds/adapters";
import { useAction } from "@/lib/use-action";

type Adapter = "property_finder" | "bayut" | "generic";
type Format = "xml" | "json" | "csv";

export type FeedRow = {
  id: string;
  name: string;
  adapter: Adapter;
  format: Format;
  sourceUrl: string;
  itemPath: string;
  mapping: Record<string, string>;
  schedule: "daily" | "off";
  offMarketMissing: boolean;
  defaultAgentId: string | null;
  publishNew: boolean;
  isActive: boolean;
  lastSyncAt: string | null;
  lastStatus: string | null;
};

type Field = { key: string; label: string; required: boolean };
type Result = { counts: FeedRunCounts; lines: FeedRunLine[]; dryRun: boolean };

const blank: Omit<FeedRow, "id" | "lastSyncAt" | "lastStatus"> = {
  name: "",
  adapter: "property_finder",
  format: "xml",
  sourceUrl: "",
  itemPath: "",
  mapping: {},
  schedule: "daily",
  offMarketMissing: true,
  defaultAgentId: null,
  publishNew: false,
  isActive: true,
};

const actionLabels: Record<FeedRunLine["action"], string> = {
  create: "New",
  update: "Update",
  unchanged: "No change",
  skip: "Skipped",
  off_market: "Off-market",
};

/**
 * Setup -> Listing feeds (Phase 6): feeds to import from (portal XML or any file with a field
 * mapping), a dry run before the first import, "Sync now", uploads, a log per sync, and the
 * export feed addresses for portals.
 */
export function FeedsManager({
  feeds,
  agents,
  fields,
  exportUrls,
  readOnly,
}: {
  feeds: FeedRow[];
  agents: Array<{ id: string; name: string }>;
  fields: Field[];
  exportUrls: Array<{ label: string; url: string }>;
  readOnly?: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<(typeof blank & { id: string | null }) | null>(null);
  const [keys, setKeys] = useState<string[]>([]);
  const [upload, setUpload] = useState<{ name: string; text: string } | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [runsFor, setRunsFor] = useState<string | null>(null);
  const [runs, setRuns] = useState<Awaited<ReturnType<typeof feedRuns>> | null>(null);
  const [deleting, setDeleting] = useState<FeedRow | null>(null);

  const save = useAction(saveFeed, {
    success: "Feed saved",
    onSuccess: () => {
      setEditing(null);
      router.refresh();
    },
  });
  const inspect = useAction(inspectFeedFile, {
    onSuccess: (d) => {
      setKeys(d.keys);
      toast.success(`Found ${d.count} listings and ${d.keys.length} fields.`);
    },
  });
  const sync = useAction(syncFeed);
  const remove = useAction(deleteFeed, {
    success: "Feed deleted. Its listings stay.",
    onSuccess: () => router.refresh(),
  });
  const history = useAction(feedRuns);

  const run = async (feed: FeedRow, dryRun: boolean) => {
    const res = await sync.run({ id: feed.id, dryRun, text: upload?.text });
    if (!res.ok) return;
    setResult({ counts: res.data.counts, lines: res.data.lines, dryRun });
    if (!dryRun) {
      toast.success("Sync finished");
      router.refresh();
    }
  };

  const readFile = async (file: File | undefined) => {
    if (!file) return setUpload(null);
    if (file.size > 25 * 1024 * 1024) return toast.error("That file is larger than 25 MB.");
    setUpload({ name: file.name, text: await file.text() });
  };

  return (
    <div className="flex flex-col gap-8">
      <FormSection
        title="Your listings for portals"
        description="Give these addresses to the portals: they pull your live listings (with photos, agent and permit number) from them."
      >
        <ul className="flex flex-col gap-2">
          {exportUrls.map((e) => (
            <li key={e.url} className="flex flex-wrap items-center gap-2 text-[14px]">
              <span className="w-40 font-medium text-ink">{e.label}</span>
              <code className="rounded-button bg-surface-muted px-2 py-1 text-[13px]">{e.url}</code>
              <Button
                type="button"
                size="sm"
                variant="ghost"
                onClick={() =>
                  void navigator.clipboard
                    .writeText(e.url)
                    .then(() => toast.success("Address copied"))
                }
              >
                <CopyIcon className="size-4" aria-hidden />
                Copy
              </Button>
            </li>
          ))}
        </ul>
      </FormSection>

      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <h2 className="text-[16px] font-semibold text-ink">Import feeds</h2>
          {!readOnly && (
            <Button
              type="button"
              onClick={() => {
                setKeys([]);
                setEditing({ ...blank, id: null });
              }}
            >
              <PlusIcon className="size-4" aria-hidden />
              Add feed
            </Button>
          )}
        </div>

        {feeds.length === 0 ? (
          <EmptyState
            icon={<RssIcon className="size-5" aria-hidden />}
            title="No feeds yet"
            description="Add your Property Finder or Bayut feed address, or any XML, JSON or CSV export, and your listings come in and stay up to date."
          />
        ) : (
          <ul className="flex flex-col divide-y divide-border rounded-card border border-border">
            {feeds.map((f) => (
              <li key={f.id} className="flex flex-col gap-3 p-4">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-[15px] font-semibold text-ink">
                      {f.name}
                      {!f.isActive && (
                        <span className="ms-2 text-[12px] font-normal text-text-muted">
                          (paused)
                        </span>
                      )}
                    </p>
                    <p className="text-[13px] text-text-muted">
                      {adapterLabels[f.adapter]} ·{" "}
                      {f.sourceUrl
                        ? f.schedule === "daily"
                          ? "Syncs daily"
                          : "Sync by hand"
                        : "Upload a file to sync"}
                      {f.lastSyncAt &&
                        ` · Last sync ${new Date(f.lastSyncAt).toLocaleString()}${f.lastStatus && f.lastStatus !== "ok" ? `: ${f.lastStatus}` : ""}`}
                    </p>
                  </div>
                  {!readOnly && (
                    <div className="flex flex-wrap gap-2">
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        disabled={sync.pending}
                        onClick={() => void run(f, true)}
                      >
                        Dry run
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        disabled={sync.pending}
                        onClick={() => void run(f, false)}
                      >
                        {sync.pending ? "Working…" : "Sync now"}
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={async () => {
                          setRunsFor(f.id);
                          const res = await history.run({ id: f.id });
                          if (res.ok) setRuns(res);
                        }}
                      >
                        Log
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          setKeys([]);
                          setEditing({ ...f });
                        }}
                      >
                        Edit
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="ghost"
                        onClick={() => setDeleting(f)}
                      >
                        Delete
                      </Button>
                    </div>
                  )}
                </div>
                {!readOnly && (
                  <label className="text-[13px] text-text-muted">
                    Or use a file for the next dry run or sync:{" "}
                    <input
                      type="file"
                      accept=".xml,.json,.csv,text/xml,application/json,text/csv"
                      className="text-[13px]"
                      onChange={(e) => void readFile(e.target.files?.[0])}
                    />
                  </label>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {result && (
        <FormSection
          title={result.dryRun ? "Dry run: nothing was saved" : "Sync result"}
          description={`${result.counts.total} in the feed · ${result.counts.created} new · ${result.counts.updated} updated · ${result.counts.unchanged} unchanged · ${result.counts.skipped} skipped · ${result.counts.offMarket} off-market`}
        >
          <RunLines lines={result.lines} />
        </FormSection>
      )}

      {runsFor && runs?.ok && (
        <FormSection title="Sync log" description="The last 20 syncs of this feed.">
          {runs.data.runs.length === 0 ? (
            <p className="text-[13px] text-text-muted">No syncs yet.</p>
          ) : (
            <ul className="flex flex-col gap-3">
              {runs.data.runs.map((r) => (
                <li key={r.id} className="rounded-card border border-border p-3">
                  <p className="text-[14px] font-medium text-ink">
                    {new Date(r.startedAt).toLocaleString()} · {r.trigger} ·{" "}
                    <span className={cn(r.status === "failed" && "text-danger")}>{r.status}</span>
                  </p>
                  {r.error && <p className="text-[13px] text-danger">{r.error}</p>}
                  {r.counts && (
                    <p className="text-[13px] text-text-muted">
                      {r.counts.created} new · {r.counts.updated} updated · {r.counts.skipped}{" "}
                      skipped · {r.counts.offMarket} off-market
                    </p>
                  )}
                  {r.lines.some((l) => l.action === "skip") && (
                    <RunLines lines={r.lines.filter((l) => l.action === "skip")} />
                  )}
                </li>
              ))}
            </ul>
          )}
        </FormSection>
      )}

      {editing && (
        <SidePanel
          open
          onOpenChange={(o) => !o && setEditing(null)}
          title={editing.id ? "Edit feed" : "Add a feed"}
        >
          <form
            className="flex flex-col gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              void save.run(editing);
            }}
          >
            <TextInputField
              label="Name"
              required
              value={editing.name}
              onChange={(name) => setEditing({ ...editing, name })}
              error={save.fieldErrors.name?.[0]}
            />
            <SelectField
              label="Format"
              value={editing.adapter}
              onChange={(adapter) => setEditing({ ...editing, adapter })}
              options={(Object.keys(adapterLabels) as Adapter[]).map((a) => ({
                value: a,
                label: adapterLabels[a],
              }))}
            />
            <TextInputField
              label="Feed address (optional)"
              description="The portal's or CRM's export URL. Leave it empty to import from uploaded files."
              type="url"
              value={editing.sourceUrl}
              onChange={(sourceUrl) => setEditing({ ...editing, sourceUrl })}
              error={save.fieldErrors.sourceUrl?.[0]}
            />
            {editing.adapter === "generic" && (
              <>
                <SelectField
                  label="File type"
                  value={editing.format}
                  onChange={(format) => setEditing({ ...editing, format })}
                  options={[
                    { value: "xml", label: "XML" },
                    { value: "json", label: "JSON" },
                    { value: "csv", label: "CSV" },
                  ]}
                />
                {editing.format !== "csv" && (
                  <TextInputField
                    label="Where the listings are"
                    description='The path to the list of listings, e.g. "listings.listing" or "data.items".'
                    value={editing.itemPath}
                    onChange={(itemPath) => setEditing({ ...editing, itemPath })}
                  />
                )}
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    disabled={inspect.pending}
                    onClick={() =>
                      void inspect.run({
                        sourceUrl: editing.sourceUrl,
                        text: upload?.text,
                        format: editing.format,
                        itemPath: editing.itemPath,
                      })
                    }
                  >
                    {inspect.pending ? "Reading…" : "Read the feed's fields"}
                  </Button>
                  <input
                    type="file"
                    accept=".xml,.json,.csv"
                    className="text-[13px]"
                    onChange={(e) => void readFile(e.target.files?.[0])}
                  />
                </div>
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-1 text-[14px] font-semibold text-ink">Field mapping</legend>
                  <p className="text-[13px] text-text-muted">
                    Which field of the feed holds each detail. Reference, purpose and property type
                    are needed.
                  </p>
                  {[{ key: "reference", label: "Reference", required: true }, ...fields].map(
                    (f) => (
                      <label
                        key={f.key}
                        className="grid grid-cols-[1fr_1fr] items-center gap-2 text-[13px]"
                      >
                        <span className="text-ink">
                          {f.label}
                          {f.required && <span className="text-danger"> *</span>}
                        </span>
                        <input
                          list="feed-keys"
                          value={editing.mapping[f.key] ?? ""}
                          onChange={(e) =>
                            setEditing({
                              ...editing,
                              mapping: { ...editing.mapping, [f.key]: e.target.value },
                            })
                          }
                          className="rounded-button border border-border bg-surface px-2 py-1.5"
                        />
                      </label>
                    ),
                  )}
                  <datalist id="feed-keys">
                    {keys.map((k) => (
                      <option key={k} value={k} />
                    ))}
                  </datalist>
                </fieldset>
              </>
            )}
            {editing.sourceUrl && (
              <SelectField
                label="Sync"
                value={editing.schedule}
                onChange={(schedule) => setEditing({ ...editing, schedule })}
                options={[
                  { value: "daily", label: "Every day, and with Sync now" },
                  { value: "off", label: "Only with Sync now" },
                ]}
              />
            )}
            <SelectField
              label="Agent when the feed's agent is not found"
              value={editing.defaultAgentId ?? ""}
              onChange={(v) => setEditing({ ...editing, defaultAgentId: v || null })}
              options={[
                { value: "", label: "Nobody (fix by hand)" },
                ...agents.map((a) => ({ value: a.id, label: a.name })),
              ]}
            />
            <SwitchField
              label="Take listings off the market when they leave the feed"
              description="They are never deleted, and come back when the feed has them again."
              checked={editing.offMarketMissing}
              onChange={(offMarketMissing) => setEditing({ ...editing, offMarketMissing })}
            />
            <SwitchField
              label="Publish new listings"
              description="Off: new listings wait as drafts for a person. On: they go live on the next sync, once their photos are in and the publish checks pass."
              checked={editing.publishNew}
              onChange={(publishNew) => setEditing({ ...editing, publishNew })}
            />
            <SwitchField
              label="Active"
              checked={editing.isActive}
              onChange={(isActive) => setEditing({ ...editing, isActive })}
            />
            <div className="flex justify-end gap-2">
              <Button type="button" variant="ghost" onClick={() => setEditing(null)}>
                Cancel
              </Button>
              <Button type="submit" disabled={save.pending}>
                {save.pending ? "Saving…" : "Save feed"}
              </Button>
            </div>
          </form>
        </SidePanel>
      )}

      <ConfirmDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title={`Delete ${deleting?.name ?? "this feed"}?`}
        description="Its listings stay on the site; they just stop syncing."
        confirmLabel="Delete feed"
        destructive
        onConfirm={() => {
          if (deleting) void remove.run({ id: deleting.id });
          setDeleting(null);
        }}
      />
    </div>
  );
}

function RunLines({ lines }: { lines: FeedRunLine[] }) {
  if (lines.length === 0) return <p className="text-[13px] text-text-muted">Nothing to show.</p>;
  return (
    <div className="max-h-96 overflow-y-auto rounded-card border border-border">
      <table className="w-full text-[13px]">
        <thead className="bg-surface-muted text-start">
          <tr>
            <th className="px-3 py-2 text-start font-medium">Reference</th>
            <th className="px-3 py-2 text-start font-medium">What happens</th>
            <th className="px-3 py-2 text-start font-medium">Listing</th>
            <th className="px-3 py-2 text-start font-medium">Why</th>
          </tr>
        </thead>
        <tbody>
          {lines.map((l, i) => (
            <tr key={`${l.ref}-${i}`} className="border-t border-border align-top">
              <td className="px-3 py-2 font-mono">{l.ref}</td>
              <td className="px-3 py-2">{actionLabels[l.action]}</td>
              <td className="px-3 py-2">{l.title ?? ""}</td>
              <td className="px-3 py-2 text-text-muted">{l.reasons?.join(" ") ?? ""}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
