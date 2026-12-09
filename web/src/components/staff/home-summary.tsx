"use client";

/**
 * Home summaries (9 Dec 2026, docs/superpowers/specs/2026-12-09-home-summaries-design.md): counts at the top of the
 * counsellor's case queue and the police liaison's action requests. Reloads every 30 s and shortly after any event
 * on the page's own channels. Counts only. If the summary cannot load, nothing is shown and the list below works
 * as before.
 */
import Link from "next/link";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useRef, useState } from "react";
import { useRealtime } from "@/components/realtime/realtime-provider";
import type { MySummary } from "@/contracts/staff";

const POLL_MS = 30_000;

function useSummary<R extends MySummary["role"]>(role: R, channels: string[]): Extract<MySummary, { role: R }> | null {
  const [data, setData] = useState<Extract<MySummary, { role: R }> | null>(null);
  const pending = useRef<ReturnType<typeof setTimeout> | null>(null);

  const load = useCallback(async () => {
    const res = await fetch("/api/v1/staff/me/summary", { cache: "no-store" }).catch(() => null);
    if (!res?.ok) return setData(null);
    const body = (await res.json().catch(() => null)) as MySummary | null;
    setData(body?.role === role ? (body as Extract<MySummary, { role: R }>) : null);
  }, [role]);

  useEffect(() => {
    const first = setTimeout(load, 0);
    const timer = setInterval(load, POLL_MS);
    return () => {
      clearTimeout(first);
      clearInterval(timer);
      if (pending.current) clearTimeout(pending.current);
    };
  }, [load]);

  // Several events often arrive together: reload once, a moment later.
  useRealtime(channels, () => {
    if (pending.current) clearTimeout(pending.current);
    pending.current = setTimeout(() => void load(), 1_000);
  });

  return data;
}

/** Four tiles above the counsellor's own case queue. Each is a word as well as a number. */
export function CounsellorSummary({ channels, approvalsHref }: { channels: string[]; approvalsHref: string }) {
  const t = useTranslations("staff.summary");
  const s = useSummary("COUNSELLOR", channels);
  if (!s) return null;

  const tile = (key: "highRisk" | "approvals" | "followUpsToday" | "supportTasks", urgent: boolean, href?: string) => {
    const body = (
      <>
        <p className="text-xs text-ink-3">{t(key)}</p>
        <p className="num text-2xl font-semibold" data-testid={`summary-${key}`}>
          {s[key]}
        </p>
      </>
    );
    const cls = `card card-pad block ${urgent ? "border-l-[6px] border-l-danger" : ""}`;
    return href ? (
      <Link key={key} href={href} className={`${cls} hover:bg-surface-2`}>
        {body}
      </Link>
    ) : (
      <div key={key} className={cls}>
        {body}
      </div>
    );
  };

  return (
    <section className="flex flex-col gap-3" aria-label={t("counsellorTitle")} data-testid="counsellor-summary">
      <h2 className="section-title">{t("counsellorTitle")}</h2>
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {tile("highRisk", s.highRisk > 0)}
        {tile("approvals", false, approvalsHref)}
        {tile("followUpsToday", false)}
        {tile("supportTasks", false)}
      </div>
    </section>
  );
}

/** One line above the police liaison's action requests. */
export function PoliceSummary({ channels }: { channels: string[] }) {
  const t = useTranslations("staff.summary");
  const s = useSummary("POLICE_LIAISON", channels);
  if (!s) return null;
  return (
    <p role="status" className={`text-sm font-semibold ${s.overdue ? "text-danger" : "text-ink-2"}`} data-testid="police-summary">
      {t("policeLine", { new: s.new, inProgress: s.inProgress, overdue: s.overdue })}
    </p>
  );
}
