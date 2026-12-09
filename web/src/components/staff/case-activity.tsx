"use client";

/**
 * The staff "Activity" section of a case (Phase C, 9 Dec 2026): every recorded event, oldest first, from
 * GET /api/v1/staff/cases/{id}/timeline. Shows the most recent entries first-hand and the rest behind "Show all".
 * Codes (stages, bands, support types) are shown in the site language; ids are turned into staff names.
 */
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useMemo, useState } from "react";
import { ActivityTimeline, type ActivityItem } from "@/components/ui/activity-timeline";
import { useEnumLabel } from "./use-labels";

interface Event {
  id: string;
  at: string;
  kind: string;
  actor: { kind: "SYSTEM" | "STAFF" | "COMPLAINANT"; id: string | null };
  from: string | null;
  to: string | null;
  detail: Record<string, string | number | boolean>;
}

const RECENT = 8;
const BANDS = new Set(["LOW", "MODERATE", "HIGH", "CRITICAL"]);
const STAGES = new Set(["NEW", "UNDER_REVIEW", "ACTION_TAKEN", "FOLLOW_UP_SCHEDULED", "CLOSED"]);
const PERSON_KINDS = new Set(["ASSIGNED", "REASSIGNED", "UNASSIGNED"]);
const TIME_KINDS = new Set(["FOLLOW_UP_RESCHEDULED"]);
/** Detail codes worth showing; ids (follow-up, attachment) are not. */
const DETAIL_KEYS = ["rule", "trigger", "reason", "decision", "type", "channel", "organised", "reopenCount"] as const;

export function CaseActivity({ caseId, refreshKey }: { caseId: string; refreshKey: unknown }) {
  const t = useTranslations("timeline");
  const e = useEnumLabel();
  const locale = useLocale();
  const [data, setData] = useState<{ events: Event[]; people: Record<string, string> } | null>(null);
  const [failed, setFailed] = useState(false);
  const [all, setAll] = useState(false);

  useEffect(() => {
    let live = true;
    fetch(`/api/v1/staff/cases/${caseId}/timeline`, { cache: "no-store" })
      .then(async (r) => {
        if (!r.ok) throw new Error(String(r.status));
        const d = (await r.json()) as { events: Event[]; people: Record<string, string> };
        if (live) {
          setData(d);
          setFailed(false);
        }
      })
      .catch(() => live && setFailed(true));
    return () => {
      live = false;
    };
  }, [caseId, refreshKey]);

  const items = useMemo<ActivityItem[]>(() => {
    if (!data) return [];
    const dayFmt = new Intl.DateTimeFormat(locale, { weekday: "short", day: "numeric", month: "short", year: "numeric" });
    const timeFmt = new Intl.DateTimeFormat(locale, { hour: "numeric", minute: "2-digit" });
    const fullFmt = new Intl.DateTimeFormat(locale, { dateStyle: "medium", timeStyle: "short" });
    const person = (id: string | null) => (id ? (data.people[id] ?? t("actors.staff")) : "—");
    const value = (kind: string, v: string | null): string => {
      if (v === null) return "—";
      if (PERSON_KINDS.has(kind)) return person(v);
      if (TIME_KINDS.has(kind)) return Number.isNaN(Date.parse(v)) ? v : fullFmt.format(new Date(v));
      if (BANDS.has(v)) return e("bands", v);
      if (STAGES.has(v)) return e("status", v);
      return v;
    };
    const codeValue = (k: string, v: string | number | boolean): string => {
      if (typeof v === "boolean") return v ? "✓" : "—";
      if (k === "type") return e("support", String(v));
      if (k === "channel") return e("channels", String(v));
      if (k === "decision") return e("recStatus", String(v));
      return String(v).replace(/_/g, " ").toLowerCase();
    };
    return data.events.map((ev) => {
      const at = new Date(ev.at);
      const from = value(ev.kind, ev.from);
      const to = value(ev.kind, ev.to);
      const type = typeof ev.detail.type === "string" ? e("support", ev.detail.type) : "";
      const details: { label: string; value: string }[] = [];
      if (ev.from !== null) details.push({ label: t("fields.from"), value: from });
      if (ev.to !== null) details.push({ label: t("fields.to"), value: to });
      for (const k of DETAIL_KEYS) if (ev.detail[k] !== undefined) details.push({ label: t(`fields.${k}`), value: codeValue(k, ev.detail[k]!) });
      return {
        id: ev.id,
        day: dayFmt.format(at),
        time: timeFmt.format(at),
        iso: ev.at,
        title: t.has(`kinds.${ev.kind}`) ? t(`kinds.${ev.kind}`, { from, to, type }) : ev.kind,
        actor: ev.actor.kind,
        actorLabel: ev.actor.kind === "STAFF" ? person(ev.actor.id) : ev.actor.kind === "COMPLAINANT" ? t("actors.complainant") : t("actors.system"),
        details,
      };
    });
  }, [data, locale, t, e]);

  const shown = all ? items : items.slice(-RECENT);

  return (
    <section className="card card-pad flex flex-col gap-4" aria-labelledby="activity-title" data-testid="case-activity">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="activity-title" className="section-title">
          {t("title")}
        </h2>
        {data && <span className="text-xs text-ink-3">{t("count", { count: items.length })}</span>}
      </div>
      <p className="-mt-2 text-xs text-ink-3">{t("lead")}</p>
      {failed && !data && <p className="text-sm text-ink-3">{t("failed")}</p>}
      {!failed && !data && <p className="text-sm text-ink-3">{t("loading")}</p>}
      {data && items.length === 0 && <p className="text-sm text-ink-3">{t("empty")}</p>}
      {items.length > RECENT && (
        <button type="button" className="link w-fit text-sm" onClick={() => setAll((v) => !v)} aria-expanded={all}>
          {all ? t("showRecent", { count: RECENT }) : t("showAll", { count: items.length })}
        </button>
      )}
      {shown.length > 0 && <ActivityTimeline items={shown} detailsLabel={t("details")} />}
    </section>
  );
}
