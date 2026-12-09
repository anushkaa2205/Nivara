/**
 * My cases (9 Dec 2026): the signed-in person's home. A dark band like the home page hero (greeting, the marigold
 * "Register a new complaint", 112 and 14566), then the complaints, newest first, each with its reference number,
 * where it stands and the support arranged, beside a short summary of the profile and the Quick exit note. With no
 * complaints yet, the page shows the stages a complaint moves through. Never a score, band or indicator. Replaces
 * the public "track by reference number" page; lives in the account area (its own header and tabs).
 * Polished 9 Dec 2026 (Nivara look): one column. The greeting and Register a new complaint on white; a note when no
 * safe contact is set; each complaint as one panel (title and status, then reference and dates on one line, the stage
 * line, and support beside View details); the contact details on file in one row at the end. 112, 14566 and Quick
 * exit are in the help bar, so the page does not repeat them.
 */
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Check, FilePenLine, ShieldAlert } from "lucide-react";
import { getFormatter, getTranslations } from "next-intl/server";
import { portalEnabled } from "@/core/portal/client";
import { listDistricts } from "@/core/portal/districts";
import { getProfile, myCases } from "@/core/person/service";
import { currentPerson } from "@/core/person/session";
import { initialsOf } from "@/lib/initials";
import { StageLine } from "@/components/theme/stage-line";
import { CASE_STATUSES } from "@/models/enums";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: (await getTranslations("person.cases"))("title") };
}

export default async function Page() {
  const p = await currentPerson();
  if (!p) redirect("/account/sign-in?next=/account"); // the layout checks too; this keeps the page safe on its own
  const [profile, cases, districts, t, pt, home, status, support, nature, format] = await Promise.all([
    getProfile(p.accountId),
    myCases(p.subjectId),
    listDistricts(),
    getTranslations("person.cases"),
    getTranslations("person.profile"),
    getTranslations("public.home"),
    getTranslations("track.status"),
    getTranslations("track.support"),
    getTranslations("portal.nature"),
    getFormatter(),
  ]);
  const first = profile.fullName.split(/\s+/)[0] ?? profile.fullName;
  const when = (iso: string) => format.dateTime(new Date(iso), { day: "numeric", month: "short", year: "numeric" });
  const district = districts.find((d) => d.code === profile.districtCode);
  const safeSet = profile.safeToCall !== null || profile.leaveMessage !== null;
  const portalOn = portalEnabled();
  // The person's own words for what happened (the categories they chose), never anything staff or the AI concluded.
  const titleOf = (n: string[]) => (n.length ? n.slice(0, 2).map((x) => nature(x)).join(", ") + (n.length > 2 ? ` ${t("natureMore", { count: n.length - 2 })}` : "") : t("complaint"));

  const stations = CASE_STATUSES.map((s) => status(s));

  return (
    <main className="flex flex-1 flex-col" data-testid="my-cases">
      {/* Who this is for and the one main action */}
      <section className="border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-5xl flex-col gap-6 px-4 py-8 md:flex-row md:items-end md:justify-between md:gap-10 md:px-8 md:py-10">
          <div className="min-w-0">
            <h1 className="display text-[2.25rem] text-ink md:text-[2.75rem]">{t("hello", { name: first })}</h1>
            <p className="mt-2.5 max-w-xl text-lead leading-relaxed text-ink-2">{t("lead")}</p>
          </div>
          {portalOn && (
            <div className="flex shrink-0 flex-col gap-2 md:items-end">
              <Link href="/start" className="btn btn-primary btn-lg w-full no-underline sm:w-auto" data-testid="new-complaint">
                <FilePenLine className="size-5" aria-hidden /> {t("newTitle")} <ArrowRight className="size-5" aria-hidden />
              </Link>
              <span className="text-sm text-ink-3">{t("newLead")}</span>
            </div>
          )}
        </div>
      </section>

      <div className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-8 px-4 py-8 md:px-8 md:py-10">
        {/* No safe contact yet: say so before anything else, with the way to fix it */}
        {!safeSet && (
          <div className="flex flex-col gap-3 rounded-xl border border-warn/20 bg-warn-soft px-5 py-4 sm:flex-row sm:items-center sm:justify-between sm:gap-6" data-testid="safe-contact-note">
            <p className="flex gap-3 text-body-sm leading-relaxed text-ink">
              <ShieldAlert className="mt-0.5 size-5 shrink-0 text-warn" aria-hidden />
              <span>
                <span className="font-semibold">
                  {pt("safeTitle")}: {pt("notSet")}.
                </span>{" "}
                {pt("safeLead")}
              </span>
            </p>
            <Link href="/account/profile#safe" className="btn btn-secondary btn-sm shrink-0 self-start no-underline sm:self-auto">
              {t("editProfile")} <ArrowRight className="size-4" aria-hidden />
            </Link>
          </div>
        )}

        {/* Complaints */}
        <section aria-labelledby="cases-title" className="min-w-0">
          <h2 id="cases-title" className="text-lg font-semibold text-ink">
            {t("listTitle", { count: cases.length })}
          </h2>

          {cases.length === 0 ? (
            <div className="mt-4 rounded-xl border border-line bg-surface" data-testid="no-cases">
              <div className="p-5 md:p-6">
                <p className="display text-[1.375rem] text-ink">{t("emptyTitle")}</p>
                <p className="mt-1.5 max-w-prose text-body-sm leading-relaxed text-ink-2">{t("emptyLead")}</p>
              </div>
              <div className="border-t border-line bg-paper/60 p-5 md:p-6">
                <p className="mb-5 text-sm font-semibold text-ink-2">{home("journeyTitle")}</p>
                <StageLine labels={stations} current={-1} />
              </div>
            </div>
          ) : (
            <ul className="mt-4 flex flex-col gap-4">
              {cases.map((c) => {
                const step = CASE_STATUSES.indexOf(c.status);
                return (
                  <li key={c.docketNumber} className="overflow-hidden rounded-xl border border-line bg-surface" data-testid="case-row">
                    <div className="px-5 pt-5 md:px-6 md:pt-6">
                      <div className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
                        <h3 className="display min-w-0 text-[1.375rem] leading-snug text-ink md:text-[1.5rem]">
                          <Link href={`/account/cases/${c.docketNumber}`} className="text-ink no-underline hover:text-brand hover:underline hover:decoration-1 hover:underline-offset-4" data-testid="case-link">
                            {titleOf(c.natures)}
                          </Link>
                        </h3>
                        <p className="inline-flex shrink-0 items-center gap-2 rounded-full bg-brand-soft px-3 py-1 text-sm font-medium text-brand-deep" data-status={c.status}>
                          <span aria-hidden className={`size-2 rounded-full ${c.status === "CLOSED" ? "bg-ink-3" : "bg-brand"}`} />
                          {status(c.status)}
                        </p>
                      </div>
                      <dl className="mt-2 flex flex-wrap gap-x-6 gap-y-1 text-body-sm">
                        <div className="flex gap-1.5">
                          <dt className="text-ink-3">{t("reference")}</dt>
                          <dd className="num font-medium text-ink">{c.docketNumber}</dd>
                        </div>
                        <div className="flex gap-1.5">
                          <dt className="text-ink-3">{t("registered")}</dt>
                          <dd className="text-ink">{when(c.registeredAt)}</dd>
                        </div>
                        <div className="flex gap-1.5">
                          <dt className="text-ink-3">{t("updated")}</dt>
                          <dd className="text-ink">{when(c.updatedAt)}</dd>
                        </div>
                      </dl>
                    </div>
                    <div className="px-5 py-6 md:px-6">
                      <StageLine labels={stations} current={step} label={t("progress")} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 border-t border-line bg-paper/60 px-5 py-3.5 md:px-6">
                      <div className="flex min-w-0 flex-wrap items-center gap-x-4 gap-y-1 text-body-sm">
                        <span className="font-semibold text-ink">{t("support")}</span>
                        {c.support.length ? (
                          c.support.map((s) => (
                            <span key={s} className="inline-flex items-center gap-1.5 text-ink">
                              <Check className="size-3.5 text-ok" strokeWidth={3} aria-hidden /> {support(s)}
                            </span>
                          ))
                        ) : (
                          <span className="text-ink-2">{t("noSupport")}</span>
                        )}
                      </div>
                      <Link href={`/account/cases/${c.docketNumber}`} className="btn btn-secondary btn-sm shrink-0 no-underline" aria-label={`${t("open")}: ${c.docketNumber}`}>
                        {t("open")} <ArrowRight className="size-4" aria-hidden />
                      </Link>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        {/* The contact details on file, in one row */}
        <section aria-labelledby="me-title" className="flex flex-col gap-4 rounded-xl border border-line bg-surface px-5 py-4 sm:flex-row sm:items-center sm:justify-between md:px-6" data-testid="profile-summary">
          <div className="flex min-w-0 items-center gap-3.5">
            <span className="grid size-11 shrink-0 place-items-center rounded-full bg-brand-soft font-semibold text-brand-deep" aria-hidden>
              {initialsOf(profile.fullName)}
            </span>
            <div className="min-w-0">
              <h2 id="me-title" className="truncate font-semibold text-ink">
                {profile.fullName}
              </h2>
              <dl className="mt-0.5 flex flex-wrap gap-x-5 gap-y-0.5 text-sm text-ink-2">
                <div className="flex gap-1.5">
                  <dt className="sr-only">{pt("phone")}</dt>
                  <dd className="num text-ink">{profile.phone}</dd>
                </div>
                <div className="flex gap-1.5">
                  <dt className="sr-only">{pt("district")}</dt>
                  <dd>{district ? district.name : pt("notSet")}</dd>
                </div>
                {safeSet && (
                  <div className="flex items-center gap-1.5">
                    <dt>{pt("safeTitle")}</dt>
                    <dd className="inline-flex items-center gap-1 text-ink">
                      <Check className="size-3.5 text-ok" strokeWidth={3} aria-hidden /> {t("safeDone")}
                    </dd>
                  </div>
                )}
              </dl>
            </div>
          </div>
          <Link href="/account/profile" className="link inline-flex shrink-0 items-center gap-1.5 text-body-sm font-medium">
            {t("editProfile")} <ArrowRight className="size-4" aria-hidden />
          </Link>
        </section>
      </div>
    </main>
  );
}
