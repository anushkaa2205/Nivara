/**
 * One of the person's own complaints (Phase C, 9 Dec 2026): what they registered, where it stands, the support
 * arranged, and each step taken on it, oldest first. Found only on the person's own Subject; any other reference
 * number is "not found" (the old public tracking page is not coming back). Never a score, band, indicator, staff
 * name, contact detail or support reasoning (rule 1): the steps are the complainant view of the case timeline.
 * C.6 (9 Dec 2026): the documents the person added, each one a download of their own file
 * (`GET /api/person/cases/{docket}/documents/{id}`).
 * Reorganised 10 Dec 2026 (Anushka): the complaint itself, word for word as registered, with the details the person
 * gave under it; the page reads as one sheet (complaint, then what has happened, then documents) beside one quiet
 * rail (support arranged, how to call). The title, status, dates and stages sit together in the band at the top.
 */
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { ArrowLeft, Check, Download, FileText, ImageIcon, Phone } from "lucide-react";
import type { ReactNode } from "react";
import { formatSize } from "@/components/portal/attachments";
import { getFormatter, getTranslations } from "next-intl/server";
import { ExpandableText } from "@/components/person/expandable-text";
import { StageLine } from "@/components/theme/stage-line";
import { ActivityTimeline, type ActivityItem } from "@/components/ui/activity-timeline";
import { myCase } from "@/core/person/service";
import { currentPerson } from "@/core/person/session";
import { CASE_STATUSES } from "@/models/enums";

export const dynamic = "force-dynamic";

type Params = { params: Promise<{ docket: string }> };

/** Longer than this, the account starts folded to its first lines */
const FOLD_AT = 900;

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

  const [t, ct, tl, status, support, nature, fields, clarify, format] = await Promise.all([
    getTranslations("person.case"),
    getTranslations("person.cases"),
    getTranslations("timeline"),
    getTranslations("track.status"),
    getTranslations("track.support"),
    getTranslations("portal.nature"),
    getTranslations("portal.fields"),
    getTranslations("portal.clarify"),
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

  // The details the person gave, in their own words; anything they left out reads "Not given"
  const notGiven = <span className="text-ink-3">{t("none")}</span>;
  const words = (s: string | undefined) => (s?.trim() ? <span className="whitespace-pre-line">{s.trim()}</span> : notGiven);
  const details: { key: string; label: string; value: ReactNode }[] = [];
  if (c.complaint) {
    const i = c.complaint.incident;
    const whenValue =
      i.when.choice === "EXACT" && i.when.date
        ? format.dateTime(new Date(`${i.when.date}T12:00:00Z`), { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" })
        : i.when.choice === "APPROXIMATE"
          ? i.when.text
          : null;
    details.push(
      { key: "when", label: fields("when"), value: whenValue ? words(whenValue) : i.when.choice === "UNKNOWN" || i.when.choice === "DECLINED" ? <span className="text-ink-2">{clarify(`whenChoice.${i.when.choice}`)}</span> : notGiven },
      { key: "where", label: fields("where"), value: i.where.declined ? <span className="text-ink-2">{clarify("whereDecline")}</span> : words(i.where.text) },
      { key: "who", label: fields("who"), value: words(i.who.text) },
      {
        key: "nature",
        label: fields("nature"),
        value: i.nature.categories.length ? (
          <ul className="flex flex-wrap gap-1.5">
            {i.nature.categories.map((n) => (
              <li key={n} className="rounded-full bg-surface-2 px-2.5 py-0.5 text-sm leading-snug text-ink">
                {nature(n)}
              </li>
            ))}
          </ul>
        ) : (
          notGiven
        ),
      },
      { key: "evidence", label: fields("evidence"), value: words(i.evidence.text) },
      { key: "context", label: fields("context"), value: words(i.context.text) },
    );
  }

  return (
    <main className="flex flex-1 flex-col" data-testid="my-case">
      {/* Where it stands: title, status, dates and the five stages, together */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto w-full max-w-5xl px-4 pb-7 pt-5 md:px-8 md:pb-9 md:pt-6">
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

          <div className="mt-6 border-t border-line pt-6">
            <h2 className="sr-only">{t("where")}</h2>
            <StageLine labels={CASE_STATUSES.map((s) => status(s))} current={step} label={ct("progress")} nowLabel={t("stepNow")} />
          </div>
        </div>
      </section>

      <div className="mx-auto grid w-full max-w-5xl flex-1 grid-cols-1 content-start items-start gap-6 px-4 py-8 md:px-8 md:py-10 lg:grid-cols-[minmax(0,1fr)_18rem] lg:gap-8">
        <div className="min-w-0 divide-y divide-line rounded-xl border border-line bg-surface">
          {/* The complaint, word for word as registered */}
          <section aria-labelledby="complaint-title" className="px-5 py-6 md:px-8 md:py-8" data-testid="my-case-complaint">
            <h2 id="complaint-title" className="display text-[1.5rem] leading-tight text-ink">
              {t("complaintTitle")}
            </h2>
            <p className="mt-1.5 max-w-[60ch] text-body-sm text-ink-2">{t("complaintLead")}</p>
            {c.complaint ? (
              <>
                <div className="mt-6 max-w-[68ch]">
                  <ExpandableText
                    text={c.complaint.description}
                    collapsible={c.complaint.description.length > FOLD_AT}
                    showAll={t("showAll")}
                    showLess={t("showLess")}
                    className="whitespace-pre-line text-[1.0625rem] leading-[1.75] text-ink"
                    testId="my-case-account"
                  />
                </div>

                <h3 className="mt-8 font-semibold text-ink">{t("detailsTitle")}</h3>
                <dl className="mt-3 border-t border-line text-body-sm" data-testid="my-case-details">
                  {details.map((d) => (
                    <div key={d.key} className="grid gap-1 border-b border-line py-3.5 sm:grid-cols-[11rem_minmax(0,1fr)] sm:gap-6">
                      <dt className="text-ink-2">{d.label}</dt>
                      <dd className="min-w-0 leading-relaxed text-ink">{d.value}</dd>
                    </div>
                  ))}
                </dl>
              </>
            ) : (
              <p className="mt-5 text-body-sm text-ink-3">{t("none")}</p>
            )}
          </section>

          {/* What has happened: the complainant view of the case timeline */}
          <section aria-labelledby="happened-title" className="px-5 py-6 md:px-8 md:py-8">
            <h2 id="happened-title" className="display text-[1.5rem] leading-tight text-ink">
              {tl("person.title")}
            </h2>
            <p className="mt-1.5 text-body-sm text-ink-2">{tl("person.lead")}</p>
            <div className="mt-6">{items.length ? <ActivityTimeline items={items} detailsLabel={tl("details")} testId="my-case-timeline" /> : <p className="text-body-sm text-ink-3">{tl("empty")}</p>}</div>
          </section>

          {c.documents.length > 0 && (
            <section aria-labelledby="documents-title" className="px-5 py-6 md:px-8 md:py-8" data-testid="my-case-documents">
              <h2 id="documents-title" className="display text-[1.5rem] leading-tight text-ink">
                {t("documents.title")}
              </h2>
              <p className="mt-1.5 max-w-[60ch] text-body-sm text-ink-2">{t("documents.lead")}</p>
              <ul className="mt-5 divide-y divide-line border-y border-line">
                {c.documents.map((d) => {
                  const Icon = d.mime === "application/pdf" ? FileText : ImageIcon;
                  return (
                    <li key={d.id}>
                      <a
                        href={`/api/person/cases/${encodeURIComponent(c.docketNumber)}/documents/${d.id}`}
                        download={d.name}
                        className="group -mx-2 flex min-h-14 items-center gap-3 rounded-lg px-2 py-3 no-underline hover:bg-surface-2"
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
        </div>

        {/* One quiet rail: the support arranged, then how to call about the case */}
        <aside className="divide-y divide-line rounded-xl border border-line bg-surface text-body-sm lg:sticky lg:top-6">
          <section aria-labelledby="support-title" className="p-5">
            <h2 id="support-title" className="font-semibold text-ink">
              {ct("support")}
            </h2>
            {c.support.length ? (
              <ul className="mt-3 flex flex-col gap-2" data-testid="my-case-support">
                {c.support.map((s) => (
                  <li key={s} className="flex items-start gap-2 text-ink">
                    <Check className="mt-1 size-3.5 shrink-0 text-ok" strokeWidth={3} aria-hidden /> {support(s)}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2 leading-relaxed text-ink-3">{ct("noSupport")}</p>
            )}
          </section>
          <section aria-labelledby="help-title" className="p-5">
            <h2 id="help-title" className="font-semibold text-ink">
              {t("helpTitle")}
            </h2>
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
