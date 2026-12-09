/**
 * One of the person's own complaints (Phase C, 9 Dec 2026): what they said it was about, where it stands, the
 * support arranged, and each step taken on it, oldest first. Found only on the person's own Subject; any other
 * reference number is "not found" (the old public tracking page is not coming back). Never a score, band,
 * indicator, staff name or support reasoning (rule 1): the steps are the complainant view of the case timeline.
 * Polished 9 Dec 2026 (Nivara look): the title and status on one row, the reference number and dates on one line, and
 * the five stages in a soft panel under them; below, what has happened beside what it is about, the support arranged
 * and how to call about it. Each fact appears once. C.6 (9 Dec 2026): the documents the person added, each one a
 * download of their own file (`GET /api/person/cases/{docket}/documents/{id}`).
 */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Check, Download, FileText, ImageIcon, Phone } from "lucide-react";
import { formatSize } from "@/components/portal/attachments";
import { getFormatter, getTranslations } from "next-intl/server";
import { StageLine } from "@/components/theme/stage-line";
import { ActivityTimeline, type ActivityItem } from "@/components/ui/activity-timeline";
import { myCase } from "@/core/person/service";
import { currentPerson } from "@/core/person/session";
import { CASE_STATUSES } from "@/models/enums";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ docket: string }> };

export async function generateMetadata({ params }: Params) {
  const { docket } = await params;
  return { title: (await getTranslations("person.case"))("metaTitle", { docket: decodeURIComponent(docket) }) };
}

export default async function Page({ params }: Params) {
  const { docket: raw } = await params;
  const docket = decodeURIComponent(raw);
  const p = await currentPerson();
  if (!p) redirect(`/account/sign-in?next=${encodeURIComponent(`/account/cases/${docket}`)}`);
  const c = await myCase(p.subjectId, docket);
  if (!c) notFound();

  const [t, ct, tl, status, support, nature, format] = await Promise.all([
    getTranslations("person.case"),
    getTranslations("person.cases"),
    getTranslations("timeline"),
    getTranslations("track.status"),
    getTranslations("track.support"),
    getTranslations("portal.nature"),
    getFormatter(),
  ]);
  const when = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
  const title = c.natures.length ? c.natures.slice(0, 2).map((n) => nature(n)).join(", ") + (c.natures.length > 2 ? ` ${ct("natureMore", { count: c.natures.length - 2 })}` : "") : ct("complaint");
  const step = CASE_STATUSES.indexOf(c.status);

  const by = { COMPLAINANT: tl("person.you"), STAFF: tl("person.helpline"), SYSTEM: tl("person.system") } as const;
  const items: ActivityItem[] = c.events.map((e) => {
    const at = new Date(e.at);
    return {
      id: e.id,
      day: format.dateTime(at, { weekday: "short", day: "numeric", month: "short", year: "numeric" }),
      time: format.dateTime(at, { hour: "numeric", minute: "2-digit" }),
      iso: e.at,
      title: tl(`person.${e.kind}`, { to: e.to ? status(e.to) : "" }),
      actor: e.by,
      actorLabel: by[e.by],
    };
  });

  return (
    <main className="flex flex-1 flex-col" data-testid="my-case">
      <section className="border-b border-line bg-surface">
        <div className="mx-auto w-full max-w-5xl px-4 pb-8 pt-5 md:px-8 md:pb-10 md:pt-6">
          <Link href="/account" className="-ml-1 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-body-sm text-ink-2 no-underline hover:text-brand">
            <ArrowLeft className="size-4" aria-hidden /> {t("back")}
          </Link>
          <div className="mt-2 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
            <h1 className="display min-w-0 max-w-3xl text-[2rem] leading-tight text-ink md:text-[2.5rem]">{title}</h1>
            <span className="mt-1 inline-flex shrink-0 items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-sm font-medium text-brand-deep md:mt-2" data-status={c.status}>
              <span aria-hidden className={`size-2 rounded-full ${c.status === "CLOSED" ? "bg-ink-3" : "bg-brand"}`} />
              {status(c.status)}
            </span>
          </div>
          <dl className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-body-sm">
            <div className="flex gap-1.5">
              <dt className="text-ink-3">{ct("reference")}</dt>
              <dd className="num font-medium text-ink" data-testid="case-docket">
                {c.docketNumber}
              </dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-ink-3">{ct("registered")}</dt>
              <dd className="text-ink">{when(c.registeredAt)}</dd>
            </div>
            <div className="flex gap-1.5">
              <dt className="text-ink-3">{ct("updated")}</dt>
              <dd className="text-ink">{when(c.updatedAt)}</dd>
            </div>
          </dl>

          {/* Where it stands: the five stages, the current one marked */}
          <section aria-labelledby="where-title" className="mt-7 rounded-xl border border-line bg-paper/60 px-5 py-5 md:px-6 md:py-6">
            <h2 id="where-title" className="mb-5 text-sm font-semibold text-ink-2">
              {t("where")}
            </h2>
            <StageLine labels={CASE_STATUSES.map((s) => status(s))} current={step} label={ct("progress")} nowLabel={t("stepNow")} />
          </section>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 content-start items-start gap-6 px-4 py-8 md:px-8 md:py-10 lg:grid-cols-[minmax(0,1fr)_19rem] lg:gap-8">
        {/* What has happened: the complainant view of the case timeline */}
        <section aria-labelledby="happened-title" className="min-w-0 rounded-xl border border-line bg-surface p-5 md:p-6">
          <h2 id="happened-title" className="display text-[1.375rem] text-ink">
            {tl("person.title")}
          </h2>
          <p className="mt-1 text-body-sm text-ink-2">{tl("person.lead")}</p>
          <div className="mt-5 border-t border-line pt-5">{items.length ? <ActivityTimeline items={items} detailsLabel={tl("details")} testId="my-case-timeline" /> : <p className="text-body-sm text-ink-3">{tl("empty")}</p>}</div>
        </section>

        <aside className="flex flex-col gap-6">
          <section aria-labelledby="about-title" className="rounded-xl border border-line bg-surface">
            <h2 id="about-title" className="px-5 pt-5 font-semibold text-ink">
              {t("details")}
            </h2>
            <dl className="mt-3 divide-y divide-line border-t border-line text-body-sm">
              <div className="px-5 py-3.5">
                <dt className="text-ink-2">{t("whatHappened")}</dt>
                <dd className="mt-1.5">
                  {c.natures.length ? (
                    <ul className="flex flex-wrap gap-1.5">
                      {c.natures.map((n) => (
                        <li key={n} className="rounded-full bg-surface-2 px-2.5 py-1 text-sm leading-snug text-ink">
                          {nature(n)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="text-ink-3">{t("none")}</span>
                  )}
                </dd>
              </div>
              <div className="px-5 py-3.5">
                <dt className="text-ink-2">{ct("support")}</dt>
                <dd className="mt-1.5">
                  {c.support.length ? (
                    <ul className="flex flex-col gap-1.5">
                      {c.support.map((s) => (
                        <li key={s} className="flex items-start gap-1.5 text-ink">
                          <Check className="mt-1 size-3.5 shrink-0 text-ok" strokeWidth={3} aria-hidden /> {support(s)}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <span className="leading-relaxed text-ink-3">{ct("noSupport")}</span>
                  )}
                </dd>
              </div>
            </dl>
          </section>

          {c.documents.length > 0 && (
            <section aria-labelledby="documents-title" className="rounded-xl border border-line bg-surface" data-testid="my-case-documents">
              <h2 id="documents-title" className="px-5 pt-5 font-semibold text-ink">
                {t("documents.title")}
              </h2>
              <p className="px-5 pt-1 text-body-sm leading-relaxed text-ink-2">{t("documents.lead")}</p>
              <ul className="mt-3 divide-y divide-line border-t border-line">
                {c.documents.map((d) => {
                  const Icon = d.mime === "application/pdf" ? FileText : ImageIcon;
                  return (
                    <li key={d.id}>
                      <a
                        href={`/api/person/cases/${encodeURIComponent(c.docketNumber)}/documents/${d.id}`}
                        download={d.name}
                        className="group flex min-h-14 items-center gap-3 px-5 py-3 no-underline hover:bg-surface-2"
                        aria-label={t("documents.download", { name: d.name })}
                        data-testid="my-case-document"
                      >
                        <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-surface-2 text-ink-2" aria-hidden>
                          <Icon className="size-4" />
                        </span>
                        <span className="flex min-w-0 flex-1 flex-col">
                          <span className="truncate text-sm font-medium text-ink" title={d.name}>
                            {d.name}
                          </span>
                          <span className="text-xs text-ink-3">
                            {d.format} · {formatSize(d.bytes)} · {when(d.addedAt)}
                          </span>
                        </span>
                        <Download className="size-4 shrink-0 text-ink-3 group-hover:text-brand" aria-hidden />
                      </a>
                    </li>
                  );
                })}
              </ul>
            </section>
          )}

          <section className="rounded-xl border border-line bg-surface p-5 text-body-sm">
            <p className="font-semibold text-ink">{t("helpTitle")}</p>
            <p className="mt-1.5 leading-relaxed text-ink-2">{t("helpBody")}</p>
            <div className="mt-4 grid grid-cols-2 gap-2">
              <a href="tel:14566" className="btn btn-secondary">
                <Phone className="size-4" aria-hidden /> 14566
              </a>
              <a href="tel:112" className="btn btn-danger">
                <Phone className="size-4" aria-hidden /> 112
              </a>
            </div>
          </section>
        </aside>
      </div>
    </main>
  );
}
