/**
 * Case activity timeline, presentation only (Phase C, 9 Dec 2026). No hooks, so it renders inside a server page
 * (the person's case page) and inside a client component (the staff case screen) alike. Callers translate and
 * format everything first; this only lays it out: entries grouped by day, a rail with one marker per entry whose
 * shape tells who acted (Nivara itself: hollow; staff: filled; the complainant: marigold), and the codes behind an
 * entry folded into a "Details" disclosure.
 */
export type ActivityActor = "SYSTEM" | "STAFF" | "COMPLAINANT";

export interface ActivityItem {
  id: string;
  /** The day heading this entry sits under, already formatted */
  day: string;
  /** The time, already formatted */
  time: string;
  /** Machine-readable time for <time dateTime> */
  iso: string;
  title: string;
  actor: ActivityActor;
  actorLabel: string;
  /** Previous and new value, codes already turned into words */
  details?: { label: string; value: string }[];
}

const MARKER: Record<ActivityActor, string> = {
  SYSTEM: "border-2 border-ink-3 bg-surface",
  STAFF: "bg-brand ring-4 ring-brand-soft",
  COMPLAINANT: "bg-marigold-deep ring-4 ring-marigold/25",
};

export function ActivityTimeline({ items, detailsLabel, testId = "timeline" }: { items: ActivityItem[]; detailsLabel: string; testId?: string }) {
  const days: { day: string; items: ActivityItem[] }[] = [];
  for (const it of items) {
    const last = days.at(-1);
    if (last && last.day === it.day) last.items.push(it);
    else days.push({ day: it.day, items: [it] });
  }
  return (
    <ol className="flex flex-col gap-6" data-testid={testId}>
      {days.map((d) => (
        <li key={d.day}>
          <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-ink-3">{d.day}</p>
          <ol className="relative flex flex-col">
            {d.items.map((it, i) => (
              <li key={it.id} className="relative grid grid-cols-[1.25rem_minmax(0,1fr)] gap-x-3 pb-4 last:pb-0" data-testid="timeline-event" data-actor={it.actor}>
                {i < d.items.length - 1 && <span aria-hidden className="absolute left-[0.5625rem] top-4 bottom-0 w-px bg-line" />}
                <span aria-hidden className={`relative mt-1.5 size-2.5 justify-self-center rounded-full ${MARKER[it.actor]}`} />
                <div className="min-w-0">
                  <p className="text-body-sm leading-snug text-ink">{it.title}</p>
                  <p className="mt-0.5 text-xs text-ink-3">
                    <time dateTime={it.iso} className="num">
                      {it.time}
                    </time>
                    <span aria-hidden> · </span>
                    {it.actorLabel}
                  </p>
                  {!!it.details?.length && (
                    <details className="group mt-1.5 text-xs">
                      <summary className="w-fit cursor-pointer select-none text-ink-2 hover:text-ink">{detailsLabel}</summary>
                      <dl className="mt-1.5 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-4 gap-y-1 rounded-lg bg-surface-2/70 px-3 py-2">
                        {it.details.map((x) => (
                          <div key={x.label} className="contents">
                            <dt className="text-ink-3">{x.label}</dt>
                            <dd className="break-words text-ink">{x.value}</dd>
                          </div>
                        ))}
                      </dl>
                    </details>
                  )}
                </div>
              </li>
            ))}
          </ol>
        </li>
      ))}
    </ol>
  );
}
