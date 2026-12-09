"use client";

/**
 * Step 6, Registered (plan §6.3; complaint registration since 4 Dec 2026): shown only after the module
 * stored the complaint and returned the docket number. The reference number is the largest thing on the
 * page, with Copy and "See it in My cases" (9 Dec 2026: tracking lives in the person's account), then the date it was registered, what happens next, follow-up if the person
 * asked for it, and the numbers to call. No promise of contact or of a response time: the system
 * guarantees neither. The optional wellbeing assessment is not offered yet (deferred, 4 Dec 2026).
 * Layout (round K, 9 Dec 2026): a green tick and the heading, the reference number on a ticket with "See it in My
 * cases" and Copy, then "What happens next" as the same status line My cases uses (Registered is Now), and the
 * numbers to call.
 */
import Link from "next/link";
import { ArrowRight, Check, Copy, Home, Phone } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { StageLine } from "@/components/theme/stage-line";
import { CASE_STATUSES } from "@/models/enums";

export function Registered({ docketNumber, submittedAt, followUp, onHome }: { docketNumber: string; submittedAt: Date | null; followUp: boolean; onHome: () => void }) {
  const format = useFormatter();
  const t = useTranslations("portal.registered");
  const h = useTranslations("public.header");
  const status = useTranslations("track.status");
  const c = useTranslations("person.case");
  const [copied, setCopied] = useState(false);
  async function copy() {
    try {
      await navigator.clipboard.writeText(docketNumber);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch {
      /* clipboard unavailable: the number is on screen */
    }
  }
  return (
    <div className="flex flex-col gap-6" data-testid="registered">
      <header className="flex flex-col gap-2" aria-labelledby="registered-title">
        <span className="grid size-12 place-items-center rounded-full bg-ok-soft text-ok" aria-hidden>
          <Check className="size-6" strokeWidth={2.5} />
        </span>
        <h1 id="registered-title" className="display mt-3 text-[1.875rem] leading-tight text-ink lg:text-[2.375rem]">
          {t("title")}
        </h1>
        <p className="max-w-2xl text-body-sm leading-relaxed text-ink-2 md:text-lead">{t("lead")}</p>
      </header>

      <section className="overflow-hidden rounded-xl border border-line" aria-labelledby="docket-label">
        <div className="bg-brand-soft/70 px-5 py-5 md:px-6">
          <p id="docket-label" className="text-sm text-ink-2">
            {t("docketLabel")}
          </p>
          <p className="num mt-1 select-all break-all text-[1.5rem] font-medium tracking-wide text-ink md:text-[1.875rem]" data-testid="docket">
            {docketNumber}
          </p>
          {submittedAt && (
            <p className="mt-2 text-body-sm text-ink-2" data-testid="registered-on">
              {t("registeredOn", { date: format.dateTime(submittedAt, { dateStyle: "long", timeStyle: "short" }) })}
            </p>
          )}
          <p className="mt-0.5 text-body-sm text-ink-2">{t("keep")}</p>
        </div>
        <div className="flex flex-col gap-2.5 px-5 py-4 sm:flex-row md:px-6">
          <Link href="/account" className="btn btn-primary btn-lg" data-testid="track-this">
            {t("track")} <ArrowRight className="size-5" aria-hidden />
          </Link>
          <button type="button" onClick={copy} className="btn btn-secondary btn-lg" data-testid="copy-docket">
            {copied ? <Check className="size-5" aria-hidden /> : <Copy className="size-5" aria-hidden />} {copied ? t("copied") : t("copy")}
          </button>
        </div>
      </section>

      <section className="border-t border-line pt-5" aria-labelledby="next-title" data-testid="registered-next">
        <h2 id="next-title" className="font-semibold text-ink">
          {t("nextTitle")}
        </h2>
        <div className="mt-4">
          <StageLine labels={CASE_STATUSES.map((s) => status(s))} current={0} label={t("nextTitle")} nowLabel={c("stepNow")} vertical testId="registered-stages" />
        </div>
        <p className="mt-4 text-body-sm leading-relaxed text-ink-2">{t("next3")}</p>
        {followUp && (
          <p className="mt-2 flex gap-2 text-body-sm leading-relaxed text-ink-2" data-testid="registered-follow-up">
            <Check aria-hidden className="mt-0.5 size-4 shrink-0 text-ok" />
            {t("followUp")}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-3 border-t border-line pt-5">
        <h2 className="font-semibold text-ink">{t("helpTitle")}</h2>
        <div className="flex flex-wrap gap-3">
          <a href="tel:14566" className="btn btn-secondary">
            <Phone className="size-4" aria-hidden /> {h("helpline")}
          </a>
          <a href="tel:112" className="btn btn-danger">
            <Phone className="size-4" aria-hidden /> {h("emergency")}
          </a>
        </div>
      </section>

      <Link href="/" onClick={onHome} className="btn btn-quiet self-start px-0" data-testid="back-home">
        <Home className="size-4" aria-hidden /> {t("home")}
      </Link>
    </div>
  );
}
