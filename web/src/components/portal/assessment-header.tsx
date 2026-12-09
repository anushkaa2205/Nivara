"use client";

/**
 * AssessmentHeader (2 Dec 2026, plan §6.3): the journey's only navigation. Nivara and "A space to be
 * heard" on the left; Quick exit, language, Privacy and "My cases" on the right (9 Dec 2026: the same bar as the
 * account area, and leaving goes back to My cases). No public site links and no Staff login during the journey.
 * Leaving asks first once the person has written anything or the case has started (what was sent has already
 * reached the helpline; no case number without Submit; nothing is saved).
 * Since 9 Dec 2026 Quick exit and the language switcher sit in the help bar above; this row keeps
 * Nivara, the tagline, Privacy and My cases, each named in words.
 */
import { FolderOpen, ShieldCheck } from "lucide-react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { Wordmark } from "@/components/public/wordmark";
import { PortalDialog } from "./portal-dialog";
import { usePortal } from "./portal-provider";
import { PrivacyExplanation } from "./privacy-explanation";

export function AssessmentHeader() {
  const t = useTranslations("portal");
  const shell = useTranslations("person.shell");
  const p = usePortal();
  const router = useRouter();
  const [privacy, setPrivacy] = useState(false);
  const [exit, setExit] = useState(false);
  const started = (!!p.interactionId || !!p.account.trim()) && p.stage !== "registered";

  function leave() {
    setExit(false);
    p.reset();
    router.push("/account");
  }

  return (
    <header className="border-b border-line bg-surface" data-testid="assessment-header">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-4 md:px-8">
        <div className="flex min-w-0 items-center gap-4">
          <Wordmark size="md" />
          <span className="hidden h-6 w-px bg-line sm:block" aria-hidden />
          <span className="hidden truncate text-body-sm font-medium text-ink-2 sm:block">{t("header.tagline")}</span>
        </div>
        <nav aria-label={t("header.label")} className="flex shrink-0 items-center gap-1">
          <button type="button" onClick={() => setPrivacy(true)} className="btn btn-quiet btn-sm gap-1.5 px-2.5" data-testid="portal-privacy">
            <ShieldCheck className="size-4" aria-hidden />
            <span className="sr-only sm:not-sr-only">{t("bar.privacy")}</span>
          </button>
          <button type="button" onClick={() => (started ? setExit(true) : leave())} className="btn btn-secondary btn-sm gap-1.5 px-2.5" data-testid="portal-exit">
            <FolderOpen className="hidden size-4 sm:block" aria-hidden />
            {shell("myCases")}
          </button>
        </nav>
      </div>

      <PortalDialog open={privacy} onClose={() => setPrivacy(false)} title={t("privacy.title")} closeLabel={t("bar.close")} testId="privacy-dialog">
        <PrivacyExplanation />
      </PortalDialog>
      <PortalDialog open={exit} onClose={() => setExit(false)} title={t("bar.exitTitle")} closeLabel={t("bar.close")} testId="exit-dialog">
        <p className="text-body-sm leading-relaxed text-ink-2">{t("bar.exitBody")}</p>
        <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <button type="button" onClick={() => setExit(false)} className="btn btn-secondary" data-testid="exit-stay">
            {t("bar.exitStay")}
          </button>
          <button type="button" onClick={leave} className="btn btn-primary" data-testid="exit-leave">
            {t("bar.exitLeave")}
          </button>
        </div>
      </PortalDialog>
    </header>
  );
}
