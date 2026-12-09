"use client";

/**
 * The journey's frame (round K, 9 Dec 2026). Four steps and a confirmation: Before you begin · What happened ·
 * Check the details · Review and submit, then Registered.
 *
 * Desktop: one white sheet, as wide as the header above it. The steps run down a tinted rail on the left (passed
 * steps ticked, the current one ringed on white, later ones hollow; each pairs a word with a mark, never colour
 * alone), with the privacy note and "Call 14566" under them. The step itself fills the rest; its sections are split
 * by hairlines rather than separate cards, and the actions end the sheet.
 * Phone: "Step 2 of 4 · What happened" over a four-part bar, a white page, and Back / Continue in a bar that stays
 * at the bottom of the screen (StepActions). The AssessmentHeader and the help bar sit above (in the `/start` layout).
 */
import { ArrowLeft, Check, Lock, Phone } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { JOURNEY_STEPS, type StepKey } from "./journey-model";
import { PortalDialog } from "./portal-dialog";
import { PrivacyExplanation } from "./privacy-explanation";

export function PortalShell({ step, children }: { step: StepKey; children: React.ReactNode }) {
  return (
    <main className="flex w-full flex-1 flex-col lg:px-8 lg:py-6" data-testid={`portal-${step}`}>
      <div className="mx-auto flex w-full max-w-[68rem] flex-1 flex-col bg-surface lg:grid lg:flex-none lg:grid-cols-[17rem_minmax(0,1fr)] lg:overflow-hidden lg:rounded-2xl lg:border lg:border-line lg:shadow-[0_1px_2px_rgb(12_26_31/0.04),0_24px_48px_-36px_rgb(12_26_31/0.3)]">
        <JourneyRail step={step} />
        <div className="flex min-w-0 flex-col gap-6 px-4 pb-6 pt-4 sm:px-6 lg:px-11 lg:pb-8 lg:pt-8">
          {step !== "registered" && <MobileProgress step={step} />}
          {children}
        </div>
      </div>
    </main>
  );
}

function position(step: StepKey): number {
  return step === "registered" ? JOURNEY_STEPS.length : JOURNEY_STEPS.indexOf(step);
}

/** Desktop: the steps, the privacy note and the helpline, down the left of the sheet. */
function JourneyRail({ step }: { step: StepKey }) {
  const t = useTranslations("portal");
  const [privacy, setPrivacy] = useState(false);
  const current = position(step);
  return (
    <aside className="hidden border-r border-line bg-paper/70 px-4 py-6 lg:block" aria-label={t("stepsLabel")}>
      <div className="sticky top-6 flex flex-col gap-6">
        <ol className="flex flex-col" data-testid="portal-steps">
          {JOURNEY_STEPS.map((s, i) => {
            const done = i < current;
            const active = i === current;
            return (
              <li key={s} aria-current={active ? "step" : undefined} className={`relative flex gap-3 rounded-xl px-3 py-2.5 ${active ? "bg-surface ring-1 ring-line" : ""}`}>
                {i < JOURNEY_STEPS.length - 1 && <span aria-hidden className={`absolute -bottom-2.5 left-[calc(1.625rem-1px)] top-[2.375rem] w-0.5 ${done ? "bg-brand" : "bg-line"}`} />}
                <span
                  aria-hidden
                  className={`relative z-[1] grid size-7 shrink-0 place-items-center rounded-full border-2 text-[0.8125rem] font-semibold ${done ? "border-brand bg-brand text-white" : active ? "border-brand bg-surface text-brand" : "border-line bg-surface text-ink-3"}`}
                >
                  {done ? <Check className="size-3.5" strokeWidth={3} /> : i + 1}
                </span>
                <span className="flex min-w-0 flex-col pt-0.5">
                  <span className={`text-[0.9375rem] font-semibold leading-snug ${active || done ? "text-ink" : "text-ink-2"}`}>
                    {t(`steps.${s}`)}
                    {done && <span className="sr-only"> ({t("stepDone")})</span>}
                  </span>
                  <span className="text-[0.8125rem] leading-snug text-ink-3">{t(`stepSub.${s}`)}</span>
                </span>
              </li>
            );
          })}
        </ol>

        <div className="border-t border-line pt-5 text-sm leading-relaxed text-ink-2">
          <p className="flex items-center gap-2 font-semibold text-ink">
            <Lock className="size-4 text-brand" aria-hidden /> {t("rail.privacyTitle")}
          </p>
          <p className="mt-1.5">{t("rail.privacyBody")}</p>
          <button type="button" onClick={() => setPrivacy(true)} className="link mt-1.5 text-left text-sm" data-testid="rail-privacy">
            {t("rail.privacyLink")}
          </button>
        </div>

        <div className="border-t border-line pt-5">
          <p className="flex items-center gap-2 text-sm font-semibold text-ink">
            <Phone className="size-4 text-brand" aria-hidden /> {t("rail.talkTitle")}
          </p>
          <a href="tel:14566" className="btn btn-secondary btn-sm mt-3">
            {t("rail.call")}
          </a>
        </div>
      </div>
      <PortalDialog open={privacy} onClose={() => setPrivacy(false)} title={t("privacy.title")} closeLabel={t("bar.close")} testId="rail-privacy-dialog">
        <PrivacyExplanation />
      </PortalDialog>
    </aside>
  );
}

/** Phone and tablet: "Step 2 of 4 · What happened" over a four-part bar. */
function MobileProgress({ step }: { step: StepKey }) {
  const t = useTranslations("portal");
  const current = position(step);
  return (
    <nav aria-label={t("stepsLabel")} className="flex flex-col gap-2 lg:hidden" data-testid="portal-steps-mobile">
      <p className="text-body-sm text-ink-2">
        {t("stepOf", { n: current + 1, total: JOURNEY_STEPS.length })} · <span className="font-semibold text-ink">{t(`steps.${step}`)}</span>
      </p>
      <div className="grid grid-cols-4 gap-1" aria-hidden>
        {JOURNEY_STEPS.map((s, i) => (
          <span key={s} className={`h-1 rounded-full ${i <= current ? "bg-brand" : "bg-line"}`} />
        ))}
      </div>
    </nav>
  );
}

/**
 * A step's actions. Phone: a bar that stays at the bottom of the screen while the step scrolls (the main action
 * fills it). Desktop: the end of the sheet, Back on the left and the main action on the right.
 */
export function StepActions({ children }: { children: React.ReactNode }) {
  return (
    <div
      className="sticky bottom-0 z-20 -mx-4 mt-2 flex items-center gap-3 border-t border-line bg-surface/95 px-4 py-3 backdrop-blur-sm sm:-mx-6 sm:px-6 lg:static lg:mx-0 lg:justify-between lg:bg-transparent lg:px-0 lg:pb-0 lg:pt-6 lg:backdrop-blur-none"
      data-testid="step-actions"
    >
      {children}
    </div>
  );
}

/** Back: an outlined arrow on phones, a quiet "← Back" on desktop. */
export function BackButton({ onClick, disabled }: { onClick: () => void; disabled?: boolean }) {
  const t = useTranslations("portal");
  return (
    <button type="button" onClick={onClick} disabled={disabled} className="btn btn-quiet border border-line px-3.5 lg:border-transparent lg:px-3" data-testid="back">
      <ArrowLeft className="size-4" aria-hidden />
      <span className="sr-only lg:not-sr-only">{t("nav.back")}</span>
    </button>
  );
}

/** The class for a step's main action: it fills the phone bar and sits at its own width on desktop. */
export const PRIMARY_ACTION = "btn btn-primary btn-lg flex-1 lg:flex-none";

export function ErrorLine({ text }: { text: string }) {
  return (
    <p role="alert" className="rounded-lg border border-danger/40 bg-danger-soft px-4 py-3 text-body-sm font-medium text-danger" data-testid="portal-error">
      {text}
    </p>
  );
}

/** The heading every step opens with: its name and one calm line. */
export function StepHeader({ title, lead }: { title: string; lead: string }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="display text-[1.875rem] leading-tight text-ink lg:text-[2.375rem]">{title}</h1>
      <p className="max-w-2xl text-body-sm leading-relaxed text-ink-2 md:text-lead">{lead}</p>
    </header>
  );
}
