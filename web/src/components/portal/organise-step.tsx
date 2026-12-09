"use client";

/**
 * Step 3, "Check the details" (round K, 9 Dec 2026: the former Organise and Details steps on one page, key
 * `organise`). The person's own words sit at the top, always one tap from "Change them". Below, one list of the
 * details a complaint needs, split by hairlines:
 *  - found in the account: the person's own words (never words the AI wrote, rules 2 and 12), marked "From your
 *    words", with "Correct this";
 *  - a gap the account did not clearly answer (fixed when the account was organised, so nothing vanishes while the
 *    person answers): the answer controls, open straight away. "When" is the one required detail, and "I don't
 *    remember" or "I'd rather not say" are real answers;
 *  - evidence and other context: optional, with "Add this".
 * No wall of "Not provided": if nothing could be organised (no consent to analyse text, or the service was
 * unavailable) every detail simply shows its answer controls. Then the contact details from the person's profile.
 */
import { ArrowRight, Check, CircleHelp, PencilLine, Sparkles, UserPen } from "lucide-react";
import { useFormatter, useTranslations } from "next-intl";
import { useState } from "react";
import { COMPLAINT_FIELDS, type ComplaintField } from "@/contracts/complaint";
import type { DistrictOption } from "./consent-fields";
import { EmergencyPanel } from "./emergency-panel";
import { FieldEditor } from "./field-editor";
import { answered, displayStatus, formProblems, todayIso, type FormProblem } from "./journey-model";
import { usePortal } from "./portal-provider";
import { BackButton, ErrorLine, PRIMARY_ACTION, StepActions, StepHeader } from "./portal-shell";

type Chip = "add" | "check" | "found" | "yours" | "optional";

const CHIP_STYLE: Record<Chip, { cls: string; icon?: typeof Check }> = {
  add: { cls: "bg-warn-soft text-warn" },
  check: { cls: "bg-warn-soft text-warn", icon: CircleHelp },
  found: { cls: "bg-ok-soft text-ok", icon: Check },
  yours: { cls: "bg-brand-soft text-brand-deep", icon: UserPen },
  optional: { cls: "bg-surface-2 text-ink-2" },
};

function FieldChip({ kind, status }: { kind: Chip; status: string }) {
  const t = useTranslations("portal.organise.chip");
  const s = CHIP_STYLE[kind];
  return (
    <span className={`inline-flex shrink-0 items-center gap-1 rounded-full px-2.5 py-0.5 text-[0.8125rem] font-semibold ${s.cls}`} data-testid="field-status" data-status={status} data-chip={kind}>
      {s.icon && <s.icon className="size-3.5" aria-hidden />} {t(kind)}
    </span>
  );
}

/** The person's account as they sent it, at the top of the page; long accounts open with "Show all". */
export function OriginalAccount() {
  const p = usePortal();
  const t = useTranslations("portal");
  const [all, setAll] = useState(false);
  const text = p.sentAccount ?? p.account;
  const long = text.length > 320;
  return (
    <section className="rounded-xl border border-line bg-paper/70 px-5 py-4" aria-labelledby="words-title" data-testid="original-account">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 id="words-title" className="text-body-sm font-semibold text-ink">
          {t("organise.wordsTitle")}
        </h2>
        <button type="button" onClick={() => p.goTo("tell")} className="link text-sm" data-testid="edit-account">
          <PencilLine className="mr-1 inline size-3.5 align-[-2px]" aria-hidden />
          {t("organise.editAccount")}
        </button>
      </div>
      <p className={`mt-2 whitespace-pre-wrap break-words text-body-sm leading-relaxed text-ink ${long && !all ? "line-clamp-4" : ""}`}>{text}</p>
      {long && (
        <button type="button" onClick={() => setAll((v) => !v)} aria-expanded={all} className="link mt-1.5 text-sm" data-testid="words-toggle">
          {all ? t("organise.hide") : t("organise.showAll")}
        </button>
      )}
    </section>
  );
}

export function OrganiseStep({ districts }: { districts: DistrictOption[] }) {
  const p = usePortal();
  const t = useTranslations("portal");
  const [tried, setTried] = useState(false);

  if (p.organising || !p.draft) {
    return (
      <div className="flex flex-col gap-6" data-testid="organising" aria-busy="true">
        <StepHeader title={t("organise.workingTitle")} lead={t("organise.workingLead")} />
        <div role="status" aria-live="polite" className="flex flex-col border-t border-line">
          <span className="sr-only">{t("organise.workingTitle")}</span>
          {COMPLAINT_FIELDS.map((k) => (
            <div key={k} className="flex items-center gap-4 border-b border-line py-4">
              <span className="w-36 shrink-0 text-sm font-medium text-ink-3">{t(`fields.${k}`)}</span>
              <span className="skeleton h-5 flex-1" />
            </div>
          ))}
        </div>
      </div>
    );
  }

  const organised = p.draft.organised;
  const problems = formProblems(p.form, todayIso());
  const show = (k: FormProblem) => tried && problems.includes(k);
  const district = districts.find((d) => d.code === p.district);

  function cont() {
    setTried(true);
    if (problems.length) {
      document.querySelector<HTMLElement>("[data-testid='field-when'] input")?.focus(); // the one detail that can be missing here
      return;
    }
    p.goTo("review");
  }

  return (
    <div className="flex flex-col gap-6" data-testid="organise">
      <StepHeader title={t("organise.title")} lead={organised ? t("organise.lead") : t("organise.leadManual")} />

      {p.emergency && <EmergencyPanel panel={p.emergency} />}

      {!organised && (
        <p className="rounded-lg bg-surface-2 px-4 py-3 text-body-sm leading-relaxed text-ink-2" data-testid="not-organised">
          {t("organise.notOrganised")}
        </p>
      )}

      <OriginalAccount />

      <section className="flex flex-col border-t border-line" aria-label={t("organise.fieldsLabel")} data-testid="organised-fields">
        {COMPLAINT_FIELDS.map((k) => (
          <FieldRow key={k} field={k} whenError={k === "when" ? (show("whenRequired") ? "whenRequired" : show("whenDate") ? "whenDate" : null) : null} />
        ))}
      </section>

      {organised && (
        <p className="-mt-2 flex items-start gap-2 text-sm leading-relaxed text-ink-3" data-testid="ai-draft-note">
          <Sparkles className="mt-0.5 size-4 shrink-0 text-brand" aria-hidden />
          <span>
            <span className="font-semibold text-ink-2">{t("organise.draftLabel")}</span> {t("organise.draftNote")}
          </span>
        </p>
      )}

      <section className="border-t border-line pt-5" aria-labelledby="contact-title" data-testid="clarify-contact">
        <h2 id="contact-title" className="font-semibold text-ink">
          {t("clarify.contactTitle")}
        </h2>
        <p className="mt-1 text-body-sm leading-relaxed text-ink-2">{t("clarify.contactWhy")}</p>
        {/* From the person's account (9 Dec 2026): the complaint always carries the profile's details. */}
        <dl className="mt-3 grid gap-x-6 gap-y-2 text-body-sm sm:grid-cols-[9rem_1fr]" data-testid="clarify-profile">
          <dt className="text-ink-3">{t("clarify.fullName")}</dt>
          <dd className="font-medium text-ink" data-testid="full-name">
            {p.form.fullName}
          </dd>
          <dt className="text-ink-3">{t("clarify.phone")}</dt>
          <dd className="num font-medium text-ink" data-testid="phone">
            {p.form.phone}
          </dd>
          <dt className="text-ink-3">{t("clarify.email")}</dt>
          <dd className="font-medium text-ink" data-testid="email">
            {p.form.email || "—"}
          </dd>
          <dt className="text-ink-3">{t("begin.district")}</dt>
          <dd className="font-medium text-ink" data-testid="clarify-district">
            {district ? `${district.name}, ${district.state}` : p.district}
          </dd>
        </dl>
        <p className="mt-3 text-xs leading-relaxed text-ink-3">
          {t("clarify.fromProfile")} {t("clarify.contactPrivacy")}
        </p>
      </section>

      {tried && problems.length > 0 && <ErrorLine text={t("clarify.fixAbove")} />}
      {p.error && <ErrorLine text={t(`errors.${p.error}`)} />}
      <StepActions>
        <BackButton onClick={() => p.goTo("tell")} disabled={p.busy} />
        <button type="button" onClick={cont} disabled={p.busy} className={PRIMARY_ACTION} data-testid="continue">
          {t("organise.continue")} <ArrowRight className="size-4" aria-hidden />
        </button>
      </StepActions>
    </div>
  );
}

/** One detail of the complaint: what the account said, or the controls to answer it. */
function FieldRow({ field: k, whenError }: { field: ComplaintField; whenError: "whenRequired" | "whenDate" | null }) {
  const p = usePortal();
  const t = useTranslations("portal");
  const [editing, setEditing] = useState(false);
  const draft = p.draft!;
  const status = displayStatus(draft, p.form, k);
  const quotes = draft.fields[k].quotes;
  const asked = (p.clarify as readonly string[]).includes(k);
  const mine = status === "YOURS";
  // "When" is the one required detail; everything else is optional, whether or not the account mentioned it.
  const chip: Chip = k === "when" && !answered(p.form, "when") ? "add" : mine ? "yours" : status === "PROVIDED" ? "found" : status === "PARTIAL" || status === "UNCLEAR" ? "check" : "optional";
  const open = asked || editing;

  return (
    <div className="flex flex-col gap-3 border-b border-line py-5 last:border-b-0" data-testid={`field-${k}`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="font-semibold text-ink">{t(`fields.${k}`)}</h2>
        <FieldChip kind={chip} status={status} />
      </div>

      {open ? (
        <>
          {asked && !mine && quotes.length > 0 && (
            <p className="text-body-sm text-ink-2" data-testid="you-wrote">
              {t("organise.youWrote")}{" "}
              {quotes.map((q, i) => (
                <span key={q}>
                  {i > 0 && "; "}
                  <span className="rounded bg-warn-soft px-1 text-ink" data-testid="quote">
                    {q}
                  </span>
                </span>
              ))}
            </p>
          )}
          <FieldEditor field={k} invalid={!!whenError} />
          {whenError && (
            <p className="text-sm text-danger" role="alert">
              {t(`clarify.err.${whenError}`)}
            </p>
          )}
          {editing && !asked && (
            <button type="button" onClick={() => setEditing(false)} className="btn btn-secondary btn-sm w-fit" data-testid="field-done">
              {t("organise.done")}
            </button>
          )}
        </>
      ) : (
        <>
          {mine ? (
            <FieldValue field={k} />
          ) : quotes.length ? (
            <ul className="flex flex-col gap-1.5">
              {k === "nature"
                ? draft.fields.nature.categories.map((c) => (
                    <li key={c.category} className="flex flex-col gap-0.5">
                      <span className="text-body-sm font-medium text-ink">{t(`nature.${c.category}`)}</span>
                      <span className="text-sm text-ink-2">
                        {t("organise.youWrote")}{" "}
                        <span className="rounded bg-warn-soft px-1 text-ink" data-testid="quote">
                          {c.quote}
                        </span>
                      </span>
                    </li>
                  ))
                : quotes.map((q) => (
                    <li key={q} className="text-body-sm leading-relaxed">
                      <span className="rounded bg-warn-soft px-1 py-0.5 text-ink [box-decoration-break:clone]" data-testid="quote">
                        {q}
                      </span>
                    </li>
                  ))}
            </ul>
          ) : (
            <p className="text-sm text-ink-3">{k === "evidence" || k === "context" ? t(`organise.empty.${k}`) : t("organise.notInAccount")}</p>
          )}
          <button type="button" onClick={() => setEditing(true)} className="link w-fit text-sm" data-testid={`correct-${k}`}>
            {quotes.length || mine ? t("organise.correct") : t("organise.add")}
            <span className="sr-only">: {t(`fields.${k}`)}</span>
          </button>
        </>
      )}
    </div>
  );
}

/** A field's value as it now stands (the person's words or choices), for Check the details and Review. */
export function FieldValue({ field }: { field: ComplaintField }) {
  const p = usePortal();
  const t = useTranslations("portal");
  const format = useFormatter();
  const f = p.form;
  let text = "";
  if (field === "when") {
    const w = f.when;
    const exact = w.date ? format.dateTime(new Date(`${w.date}T12:00:00Z`), { dateStyle: "long" }) : "";
    text = w.choice === "EXACT" ? exact : w.choice === "APPROXIMATE" ? w.text : w.choice ? t(`clarify.whenChoice.${w.choice}`) : "";
  } else if (field === "nature") text = f.nature.categories.map((c) => t(`nature.${c}`)).join(", ");
  else if (field === "where" && f.where.declined) text = t("clarify.whereDecline");
  else text = f[field].text;
  return text ? (
    <p className="whitespace-pre-wrap break-words text-body-sm leading-relaxed text-ink" data-testid={`value-${field}`}>
      {text}
    </p>
  ) : (
    <p className="text-sm text-ink-3" data-testid={`value-${field}`}>
      {t("review.notGiven")}
    </p>
  );
}
