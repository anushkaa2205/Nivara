"use client";

/**
 * Step 1, Before you begin (plan §6.3; round K, 9 Dec 2026). Three blocks split by hairlines:
 *  - the district the complaint goes to, from the person's profile, with "Change";
 *  - the required agreement, ticked by the person on every complaint (never in advance);
 *  - "Your choices": the three optional permissions as switches. When the person has filed before, their last
 *    choices are shown as a short summary with "Change" (they start from them, and every complaint still records
 *    its own consent). Leaving counsellor sharing or follow-up off says what that means, right under it.
 * Privacy sits in the step rail and the header. "I'd rather talk to someone" shows the numbers. Continue only moves
 * on: nothing is sent and no case exists until the person speaks or continues with their account (rule 6). Once the
 * case has started the choices are shown locked: the module records consent once per case.
 */
import { ArrowRight, Check, MapPin, Minus, Phone, PhoneCall, Siren } from "lucide-react";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { ConsentCard } from "./consent-card";
import { DistrictSelect, OPTIONAL_CONSENTS, type DistrictOption, type OptionalConsent } from "./consent-fields";
import { usePortal } from "./portal-provider";
import { ErrorLine, PRIMARY_ACTION, StepActions, StepHeader } from "./portal-shell";

/** Leaving these off changes what happens next, so the row says how. */
const OFF_NOTES: Partial<Record<OptionalConsent, true>> = { shareWithCounsellor: true, followUpContact: true };

export function BeginStep({ districts }: { districts: DistrictOption[] }) {
  const p = usePortal();
  const t = useTranslations("portal");
  const h = useTranslations("public.header");
  const [talk, setTalk] = useState(false);
  const [tried, setTried] = useState(false);
  const locked = !!p.interactionId;
  const known = districts.find((d) => d.code === p.district);
  const [pickDistrict, setPickDistrict] = useState(!known);
  const [editChoices, setEditChoices] = useState(false);
  const summary = p.rememberedConsent && !editChoices && !locked;

  function cont(e: FormEvent) {
    e.preventDefault();
    setTried(true);
    if (!p.agreed || !p.district) return;
    p.begin();
  }

  return (
    <form onSubmit={cont} className="flex flex-col gap-6" data-testid="begin" noValidate>
      <StepHeader title={t("begin.title")} lead={t("begin.lead")} />

      <div className="flex flex-col">
        <section className="flex items-start gap-3 border-t border-line py-4" aria-label={t("begin.district")} data-testid="district-row">
          <MapPin className="mt-0.5 size-5 shrink-0 text-brand" aria-hidden />
          <div className="min-w-0 flex-1">
            {pickDistrict && !locked ? (
              <DistrictSelect districts={districts} value={p.district} onChange={p.setDistrict} />
            ) : (
              <>
                <p className="font-semibold text-ink" data-testid="district-name">
                  {known ? `${known.name}, ${known.state}` : p.district}
                </p>
                <p className="text-body-sm text-ink-2">{t("begin.districtNote")}</p>
              </>
            )}
          </div>
          {!pickDistrict && !locked && (
            <button type="button" onClick={() => setPickDistrict(true)} className="link shrink-0 text-sm" data-testid="district-change">
              {t("begin.change")}
              <span className="sr-only">: {t("begin.district")}</span>
            </button>
          )}
        </section>

        <section className="border-t border-line" aria-label={t("begin.coreTitle")}>
          <ConsentCard
            title={t("consent.core.title")}
            body={t("consent.core.body")}
            more={t("consent.core.more")}
            agreeLabel={t("consent.core.agree")}
            required
            checked={p.agreed}
            onChange={p.setAgreed}
            disabled={locked}
            testId="consent-core"
          />
          {tried && !p.agreed && (
            <p className="-mt-1 pb-3 text-sm text-danger" role="alert" data-testid="consent-needed">
              {t("begin.needAgree")}
            </p>
          )}
        </section>

        <section className="border-t border-line pt-5" aria-labelledby="optional-title" data-testid="consent-fields">
          <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 id="optional-title" className="display text-[1.375rem] text-ink">
              {summary ? t("begin.usualTitle") : t("begin.optionalTitle")}
            </h2>
            {summary && (
              <button type="button" onClick={() => setEditChoices(true)} className="link text-sm" data-testid="choices-change">
                {t("begin.change")}
                <span className="sr-only">: {t("begin.usualTitle")}</span>
              </button>
            )}
          </div>
          <p className="mt-1 text-body-sm text-ink-2">{summary ? t("begin.usualLead") : t("begin.optionalLead")}</p>

          {summary ? (
            <ul className="mt-3 flex flex-col border-t border-line" data-testid="consent-summary">
              {OPTIONAL_CONSENTS.map((k) => {
                const on = p.consent[k];
                return (
                  <li key={k} className="flex items-start gap-3 border-b border-line py-3 last:border-b-0" data-testid={`consent-${k}`} data-checked={on}>
                    <span className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-full ${on ? "bg-brand text-white" : "border border-line bg-surface text-ink-3"}`} aria-hidden>
                      {on ? <Check className="size-3.5" strokeWidth={3} /> : <Minus className="size-3.5" />}
                    </span>
                    <span className="flex min-w-0 flex-col">
                      <span className="text-body-sm font-semibold text-ink">{t(`consent.${k}.title`)}</span>
                      <span className="text-sm text-ink-3">{on ? t("consent.on") : OFF_NOTES[k] ? t(`consent.${k}.offNote`) : t("consent.off")}</span>
                    </span>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="mt-1 flex flex-col divide-y divide-line">
              {OPTIONAL_CONSENTS.map((k) => (
                <ConsentCard
                  key={k}
                  title={t(`consent.${k}.title`)}
                  body={t(`consent.${k}.body`)}
                  more={t(`consent.${k}.more`)}
                  offNote={OFF_NOTES[k] ? t(`consent.${k}.offNote`) : undefined}
                  checked={p.consent[k]}
                  onChange={(v) => p.setConsent({ ...p.consent, [k]: v })}
                  disabled={locked}
                  testId={`consent-${k}`}
                />
              ))}
            </div>
          )}
        </section>
      </div>

      {locked && (
        <p className="rounded-lg bg-surface-2 px-4 py-3 text-body-sm text-ink" data-testid="consent-locked">
          {t("begin.locked")}
        </p>
      )}
      {p.error && <ErrorLine text={t(`errors.${p.error}`)} />}
      {talk && <TalkPanel helpline={h("helpline")} emergency={h("emergency")} />}

      <StepActions>
        <button type="button" onClick={() => setTalk((v) => !v)} aria-expanded={talk} className="btn btn-quiet border border-line px-3.5 lg:border-transparent lg:px-3" data-testid="talk">
          <Phone className="size-4" aria-hidden /> <span className="sr-only lg:not-sr-only">{t("begin.talk")}</span>
        </button>
        <button type="submit" disabled={!p.district} className={PRIMARY_ACTION} data-testid="continue">
          {locked ? t("begin.backToAccount") : t("begin.continue")} <ArrowRight className="size-4" aria-hidden />
        </button>
      </StepActions>
    </form>
  );
}

export function TalkPanel({ helpline, emergency }: { helpline: string; emergency: string }) {
  const t = useTranslations("portal.begin");
  return (
    <section className="rounded-xl bg-surface-2 p-5" data-testid="talk-panel">
      <h2 className="font-semibold text-ink">{t("talkTitle")}</h2>
      <p className="mt-1 text-sm text-ink-2">{t("talkBody")}</p>
      <div className="mt-4 flex flex-col gap-2 sm:flex-row">
        <a href="tel:14566" className="btn btn-primary">
          <PhoneCall className="size-4" aria-hidden /> {helpline}
        </a>
        <a href="tel:112" className="btn btn-danger">
          <Siren className="size-4" aria-hidden /> {emergency}
        </a>
      </div>
    </section>
  );
}
