"use client";

/**
 * District picker (9 Dec 2026), used by the complaint's Before you begin step, sign-up and Profile.
 *
 * With 120 districts a native <select> is a long OS-styled list (white box, blue highlight) that breaks the Nivara
 * look, like the language menu before it. This is a Base UI Combobox: the field looks like every other form field;
 * it opens a panel in the language menu's style with a search box ("Pune", "Tamil", "Noida" all work: it searches
 * the district, the city in brackets and the state) and the districts grouped by state. It keeps listbox keyboard
 * and screen-reader behaviour (arrows, Enter, Escape).
 *
 * Controlled (`value` + `onChange`) in the journey, or uncontrolled (`defaultValue` + `name`) inside a form, where
 * a hidden input carries the district code.
 */
import { Combobox } from "@base-ui/react/combobox";
import { Check, ChevronDown, Search } from "lucide-react";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import type { DistrictOption } from "@/components/portal/consent-fields";
import { useWorldClass } from "@/components/theme/world";

interface StateGroup {
  value: string;
  items: DistrictOption[];
}

const labelOf = (d: DistrictOption) => `${d.name}, ${d.state}`;

/** Every word typed must appear in the district, its city in brackets or its state, in any order ("mad tamil"). */
export function matchesDistrict(d: DistrictOption, query: string): boolean {
  const words = query.toLowerCase().split(/[\s,]+/).filter(Boolean);
  const text = `${d.name} ${d.state}`.toLowerCase();
  return words.every((w) => text.includes(w));
}

/** States A–Z, districts A–Z within each. */
export function groupByState(districts: readonly DistrictOption[]): StateGroup[] {
  const byState = new Map<string, DistrictOption[]>();
  for (const d of districts) byState.set(d.state, [...(byState.get(d.state) ?? []), d]);
  return [...byState.entries()]
    .sort(([a], [b]) => a.localeCompare(b, "en"))
    .map(([value, items]) => ({ value, items: items.sort((a, b) => a.name.localeCompare(b.name, "en")) }));
}

export function DistrictPicker({
  districts,
  value,
  defaultValue,
  onChange,
  name,
  id,
  disabled,
  testId = "district",
}: {
  districts: readonly DistrictOption[];
  value?: string;
  defaultValue?: string;
  onChange?: (code: string) => void;
  /** Inside a form: the field name the district code is submitted under */
  name?: string;
  id?: string;
  disabled?: boolean;
  testId?: string;
}) {
  const t = useTranslations("person.districtPicker");
  const world = useWorldClass(); // the panel opens in a portal: carry the page's look with it
  const [own, setOwn] = useState(defaultValue ?? "");
  const code = value ?? own;
  const selected = districts.find((d) => d.code === code) ?? null;
  const groups = useMemo(() => groupByState(districts), [districts]);

  return (
    <>
      <Combobox.Root
        items={groups}
        value={selected}
        onValueChange={(d: DistrictOption | null) => {
          if (!d) return; // a district is always chosen; clearing the search never clears it
          setOwn(d.code);
          onChange?.(d.code);
        }}
        filter={matchesDistrict}
        itemToStringLabel={labelOf}
        itemToStringValue={(d: DistrictOption) => d.code}
        isItemEqualToValue={(a: DistrictOption, b: DistrictOption) => a.code === b.code}
        disabled={disabled}
        autoHighlight
      >
        <Combobox.Trigger
          id={id}
          className="field group flex min-h-11 cursor-pointer items-center justify-between gap-2 text-left disabled:cursor-not-allowed disabled:opacity-60 data-[popup-open]:border-brand"
          data-testid={testId}
        >
          <span className={`truncate ${selected ? "text-ink" : "text-ink-3"}`} title={selected ? labelOf(selected) : undefined} data-testid={`${testId}-value`}>
            {selected ? labelOf(selected) : t("choose")}
          </span>
          <ChevronDown className="size-4 shrink-0 text-ink-3 transition-transform duration-150 group-data-[popup-open]:rotate-180" aria-hidden />
        </Combobox.Trigger>
        <Combobox.Portal>
          <Combobox.Positioner side="bottom" align="start" sideOffset={6} className={`z-[60] outline-none ${world}`}>
            <Combobox.Popup
              className="flex max-h-[min(26rem,var(--available-height))] w-[max(var(--anchor-width),18rem)] max-w-[calc(100vw-2rem)] origin-[var(--transform-origin)] flex-col rounded-xl border border-line bg-surface text-ink-2 shadow-raise outline-none transition-[opacity,transform] duration-150 data-[ending-style]:scale-[0.98] data-[ending-style]:opacity-0 data-[starting-style]:scale-[0.98] data-[starting-style]:opacity-0"
              data-testid={`${testId}-menu`}
            >
              <div className="relative border-b border-line p-2">
                <Search className="pointer-events-none absolute left-5 top-1/2 size-4 -translate-y-1/2 text-ink-3" aria-hidden />
                <Combobox.Input placeholder={t("search")} aria-label={t("search")} className="field min-h-10 pl-9" data-testid={`${testId}-search`} />
              </div>
              <Combobox.Empty className="px-4 py-5 text-body-sm text-ink-2 empty:hidden">{t("empty")}</Combobox.Empty>
              <Combobox.List className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-1.5 pb-1.5 empty:hidden">
                {(group: StateGroup) => (
                  <Combobox.Group key={group.value} items={group.items} className="pb-1">
                    <Combobox.GroupLabel className="sticky top-0 z-[1] bg-surface px-2.5 pb-1 pt-2 text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-ink-3">
                      {group.value}
                    </Combobox.GroupLabel>
                    <Combobox.Collection>
                      {(d: DistrictOption) => (
                        <Combobox.Item
                          key={d.code}
                          value={d}
                          className="grid cursor-pointer grid-cols-[1rem_1fr] items-center gap-2.5 rounded-lg px-2.5 py-2 text-body-sm outline-none select-none transition-colors data-[highlighted]:bg-surface-2 data-[highlighted]:text-ink data-[selected]:font-medium data-[selected]:text-brand-deep"
                          data-testid={`${testId}-option-${d.code}`}
                        >
                          <Combobox.ItemIndicator className="col-start-1 flex">
                            <Check className="size-4 text-brand" aria-hidden />
                          </Combobox.ItemIndicator>
                          <span className="col-start-2">{d.name}</span>
                        </Combobox.Item>
                      )}
                    </Combobox.Collection>
                  </Combobox.Group>
                )}
              </Combobox.List>
            </Combobox.Popup>
          </Combobox.Positioner>
        </Combobox.Portal>
      </Combobox.Root>
      {name && <input type="hidden" name={name} value={code} />}
    </>
  );
}
