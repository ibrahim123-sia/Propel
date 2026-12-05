"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import { SelectField } from "@/components/admin/fields";
import { FormSection } from "@/components/admin/page-header";
import { Button } from "@/components/ui/button";
import {
  marketPresetKeys,
  marketPresets,
  type MarketPresetKey,
} from "@/features/settings/market-presets";
import { applyMarketPreset } from "@/features/settings/preset-actions";

/** "Start from a market": one click fills the market, date and working-day settings. */
export function MarketPresetPicker({ readOnly }: { readOnly: boolean }) {
  const router = useRouter();
  const [key, setKey] = useState<MarketPresetKey | "">("");
  const [confirming, setConfirming] = useState(false);
  const [busy, setBusy] = useState(false);

  async function apply() {
    if (!key) return;
    setBusy(true);
    const res = await applyMarketPreset({ key });
    setBusy(false);
    setConfirming(false);
    if (!res.ok) return toast.error(res.error);
    toast.success(`${marketPresets[key].label} settings applied. Check them below, then adjust.`);
    router.refresh();
  }

  return (
    <FormSection
      title="Start from a market"
      description="Fills currency, units, rent habits, the permit field, phone format, map, mortgage defaults, date format, first day of the week, time zone and viewing days. Everything stays editable. Prices already entered are not converted."
    >
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
        <div className="sm:w-72">
          <SelectField
            label="Market"
            value={key}
            onChange={(v) => {
              setKey(v as MarketPresetKey);
              setConfirming(false);
            }}
            placeholder="Choose a market"
            options={marketPresetKeys.map((k) => ({ value: k, label: marketPresets[k].label }))}
            disabled={readOnly}
          />
        </div>
        {confirming ? (
          <div className="flex gap-2">
            <Button onClick={apply} disabled={busy}>
              {busy ? "Applying…" : "Yes, replace these settings"}
            </Button>
            <Button variant="outline" onClick={() => setConfirming(false)} disabled={busy}>
              Cancel
            </Button>
          </div>
        ) : (
          <Button variant="outline" onClick={() => setConfirming(true)} disabled={!key || readOnly}>
            Apply
          </Button>
        )}
      </div>
    </FormSection>
  );
}
