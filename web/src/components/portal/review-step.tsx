"use client";

/**
 * Step 5, "Review your complaint." (4 Dec 2026, plan §6.3). A document-style view of everything that
 * will be registered, in the person's own words: their details, what happened (their account, exactly
 * as they wrote it), date and place, people involved, other details, and attachments (preview only, not
 * submitted). Every section can be edited, and the original account is always shown. Never a score,
 * band, indicator or interpretation (rules 1 and 2).
 *
 * Nothing is registered until the person ticks "this is my account" and confirms once more. While the
 * complaint is being sent the page says so; Registered appears only after the module confirmed it; a
 * failure says so and Submit can be pressed again (it never registers twice).
 * Round K (9 Dec 2026): the complaint is one sheet with an "Edit" link per section; the choices the complaint was
 * started with are a row of labels at its end (they are fixed once the case has started).
 */
import { Check, Send } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import type { ComplaintField } from "@/contracts/complaint";
import { AttachmentTray } from "./attachment-tray";
import type { DistrictOption } from "./consent-fields";
import { EmergencyPanel } from "./emergency-panel";
import { formProblems, todayIso } from "./journey-model";
import { FieldValue } from "./organise-step";
import { PortalDialog } from "./portal-dialog";
import { usePortal } from "./portal-provider";
import { BackButton, ErrorLine, PRIMARY_ACTION, StepActions, StepHeader } from "./portal-shell";

export function ReviewSection({ title, onEdit, children, testId }: { title: string; onEdit?: () => void; children: React.ReactNode; testId?: string }) {
  const t = useTranslations("portal.review");
  const p = usePortal();
  return (
    <section className="border-t border-line px-5 py-4 md:px-6" data-testid={testId}>
      <div className="mb-2 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-body-sm font-semibold text-ink">{title}</h2>
        {onEdit && (
          <button type="button" onClick={onEdit} disabled={p.busy} className="link text-sm disabled:opacity-50" data-testid={`${testId}-edit`}>
            {t("edit")}
            <span className="sr-only">: {title}</span>
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="grid gap-0.5 py-1.5 sm:grid-cols-[9rem_1fr] sm:gap-4">
      <dt className="text-body-sm text-ink-3">{label}</dt>
      <dd className="min-w-0">{children}</dd>
    </div>
  );
}

export function ReviewStep({ districts }: { districts: DistrictOption[] }) {
  const p = usePortal();
  const t = useTranslations("portal");
  const names = useTranslations("languageNames");
  const locale = useLocale();
  const [mine, setMine] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [tried, setTried] = useState(false);
  const problems = formProblems(p.form, todayIso());
  const district = districts.find((d) => d.code === p.district);
  const field = (k: ComplaintField) => <FieldValue field={k} />;

  function trySubmit() {
    setTried(true);
    if (problems.length || !mine) return;
    setConfirm(true);
  }

  return (
    <div className="flex flex-col gap-6" data-testid="review">
      <StepHeader title={t("review.title")} lead={t("review.lead")} />

      {p.emergency && <EmergencyPanel panel={p.emergency} />}

      <article className="overflow-hidden rounded-xl border border-line bg-surface" aria-label={t("review.documentLabel")} data-testid="review-document">
        <header className="flex flex-col gap-0.5 bg-paper/70 px-5 py-4 md:px-6">
          <p className="display text-[1.25rem] text-ink">{t("review.documentEyebrow")}</p>
          <p className="text-sm text-ink-2">{t("review.documentNote")}</p>
        </header>

        <ReviewSection title={t("review.s1")} testId="review-you">
          <dl>
            <Row label={t("clarify.fullName")}>
              <p className="font-medium text-ink" data-testid="review-name">{p.form.fullName || "—"}</p>
            </Row>
            <Row label={t("clarify.phone")}>
              <p className="num text-ink">{p.form.phone || "—"}</p>
            </Row>
            <Row label={t("clarify.email")}>
              <p className="text-ink">{p.form.email || t("review.notGiven")}</p>
            </Row>
            <Row label={t("begin.district")}>
              <p className="text-ink">{district ? `${district.name}, ${district.state}` : p.district}</p>
            </Row>
            <Row label={t("review.language")}>
              <p className="text-ink">{names(p.language ?? locale)}</p>
            </Row>
          </dl>
        </ReviewSection>

        <ReviewSection title={t("review.s2")} onEdit={() => p.goTo("tell")} testId="review-account">
          <p className="mb-1.5 text-xs font-medium text-ink-3">{t("review.ownWords")}</p>
          <p className="display whitespace-pre-wrap break-words text-[1.0625rem] leading-relaxed text-ink [font-variation-settings:'opsz'_24]" data-testid="review-account-text">
            {p.sentAccount ?? p.account}
          </p>
        </ReviewSection>

        <ReviewSection title={t("review.s3")} onEdit={() => p.goTo("organise")} testId="review-when-where">
          <dl>
            <Row label={t("fields.when")}>{field("when")}</Row>
            <Row label={t("fields.where")}>{field("where")}</Row>
          </dl>
          {tried && (problems.includes("whenRequired") || problems.includes("whenDate")) && <p className="mt-2 text-sm text-danger" role="alert">{t("clarify.err.whenRequired")}</p>}
        </ReviewSection>

        <ReviewSection title={t("review.s4")} onEdit={() => p.goTo("organise")} testId="review-who">
          {field("who")}
        </ReviewSection>

        <ReviewSection title={t("review.s5")} onEdit={() => p.goTo("organise")} testId="review-more">
          <dl>
            <Row label={t("fields.nature")}>{field("nature")}</Row>
            <Row label={t("fields.evidence")}>{field("evidence")}</Row>
            <Row label={t("fields.context")}>{field("context")}</Row>
          </dl>
          {p.draft?.organised && <p className="mt-3 text-xs leading-relaxed text-ink-3">{t("review.draftNote")}</p>}
        </ReviewSection>

        <ReviewSection title={t("review.s6")} onEdit={() => p.goTo("tell")} testId="review-files">
          {p.files.length ? <AttachmentTray compact /> : <p className="text-sm text-ink-3">{t("review.noFiles")}</p>}
        </ReviewSection>
        <section className="border-t border-line px-5 py-4 md:px-6" data-testid="review-consent">
          <h2 className="text-body-sm font-semibold text-ink">{t("review.consentTitle")}</h2>
          <ul className="mt-2 flex flex-wrap gap-2">
          {(
            [
              ["core", true],
              ["voiceAnalysis", p.consent.voiceAnalysis],
              ["shareWithCounsellor", p.consent.shareWithCounsellor],
              ["followUpContact", p.consent.followUpContact],
            ] as const
          ).map(([k, on]) => (
            <li
              key={k}
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-[0.8125rem] font-medium ${on ? "bg-ok-soft text-ok" : "bg-surface-2 text-ink-2"}`}
              data-testid={`review-consent-${k}`}
              data-on={on}
            >
              {on && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
              {t(`consent.${k}.title`)}
              {!on && <span>: {t("consent.off")}</span>}
            </li>
          ))}
          </ul>
          <p className="mt-2.5 text-xs leading-relaxed text-ink-3">{t("review.consentNote")}</p>
        </section>
      </article>

      <section data-testid="review-next">
        <h2 className="text-body-sm font-semibold text-ink">{t("review.nextTitle")}</h2>
        <ul className="mt-1.5 flex list-disc flex-col gap-1 pl-5 text-body-sm leading-relaxed text-ink-2">
          <li>{p.consent.shareWithCounsellor ? t("review.nextShared") : t("review.nextNotShared")}</li>
          <li>{t("review.nextTrack")}</li>
        </ul>
      </section>

      <label className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 md:p-5 ${mine ? "border-brand bg-brand-soft/40" : tried ? "border-danger bg-surface" : "border-brand/40 bg-surface"}`} data-testid="confirm-mine">
        <input type="checkbox" className="mt-1 size-5 shrink-0 accent-[var(--brand)]" checked={mine} onChange={(e) => setMine(e.target.checked)} data-testid="mine" />
        <span className="flex flex-col gap-1">
          <span className="font-medium text-ink">{t("review.mine")}</span>
          <span className="text-sm text-ink-2">{t("review.mineHint")}</span>
        </span>
      </label>
      {tried && !mine && <p className="-mt-3 text-sm text-danger" role="alert">{t("review.mineNeeded")}</p>}
      {tried && problems.length > 0 && <ErrorLine text={t("review.fixFirst")} />}

      {p.busy && (
        <p role="status" className="rounded-lg bg-brand-soft px-4 py-3 text-body-sm text-ink" data-testid="submitting">
          {t("review.submitting")}
        </p>
      )}
      {p.error && !p.busy && <ErrorLine text={`${t("review.failed")} ${t(`errors.${p.error}`)}`} />}
      <StepActions>
        <BackButton onClick={() => p.goTo("organise")} disabled={p.busy} />
        <button type="button" onClick={trySubmit} disabled={p.busy} className={PRIMARY_ACTION} data-testid="submit">
          <Send className="size-4" aria-hidden /> {p.busy ? t("review.submittingShort") : p.error ? t("review.retry") : t("review.submit")}
        </button>
      </StepActions>

      <SubmissionConfirmation
        open={confirm}
        onCancel={() => setConfirm(false)}
        onConfirm={async () => {
          setConfirm(false);
          await p.submit();
        }}
      />
    </div>
  );
}

/** One calm check before the complaint is registered (it cannot be undone here). */
export function SubmissionConfirmation({ open, onCancel, onConfirm }: { open: boolean; onCancel: () => void; onConfirm: () => Promise<void> }) {
  const t = useTranslations("portal");
  const p = usePortal();
  return (
    <PortalDialog open={open} onClose={onCancel} title={t("review.confirmTitle")} closeLabel={t("bar.close")} testId="confirm-dialog">
      <p className="text-body-sm leading-relaxed text-ink-2">{t("review.confirmBody")}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <button type="button" onClick={onCancel} className="btn btn-secondary" data-testid="confirm-no">
          {t("review.confirmNo")}
        </button>
        <button type="button" onClick={() => void onConfirm()} disabled={p.busy} className="btn btn-primary" data-testid="confirm-yes">
          <Send className="size-4" aria-hidden /> {t("review.confirmYes")}
        </button>
      </div>
    </PortalDialog>
  );
}
