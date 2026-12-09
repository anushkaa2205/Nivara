"use client";

/**
 * One permission (plan §6.3; flat rows since round K, 9 Dec 2026). The rows sit in a list split by hairlines, not in
 * separate cards. The required agreement is a checkbox the person ticks themselves (never ticked in advance); the
 * optional choices are switches on the right. The whole row is the label, so a tap anywhere toggles it, and a real
 * checkbox underneath keeps it keyboard- and screen-reader-native (optional ones are announced as switches).
 * "More about this" opens the details without toggling. `offNote` says what leaving an optional choice off means.
 */
import { Check } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";

export function ConsentCard({
  title,
  body,
  more,
  checked,
  onChange,
  required,
  agreeLabel,
  offNote,
  disabled,
  testId,
}: {
  title: string;
  body: string;
  more?: string;
  checked: boolean;
  onChange: (v: boolean) => void;
  required?: boolean;
  /** Required rows: the words next to the box ("I understand and agree") */
  agreeLabel?: string;
  /** Optional rows: what "off" means, shown while it is off */
  offNote?: string;
  disabled?: boolean;
  testId?: string;
}) {
  const t = useTranslations("portal.consent");
  const id = useId();
  const box = (
    <input
      id={id}
      type="checkbox"
      role={required ? undefined : "switch"}
      className="peer sr-only"
      checked={checked}
      disabled={disabled}
      onChange={(e) => onChange(e.target.checked)}
      aria-describedby={`${id}-body`}
    />
  );
  return (
    <div className={`py-4 ${disabled ? "opacity-75" : ""}`} data-testid={testId} data-checked={checked}>
      {required ? (
        <label htmlFor={id} className={`flex gap-3.5 ${disabled ? "cursor-default" : "cursor-pointer"}`}>
          {box}
          <span
            aria-hidden
            className={`mt-0.5 grid size-6 shrink-0 place-items-center rounded-md border-2 transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 ${checked ? "border-brand bg-brand text-white" : "border-ink-3/60 bg-surface"}`}
          >
            {checked && <Check className="size-4" strokeWidth={3} />}
          </span>
          <span className="flex min-w-0 flex-1 flex-col gap-1">
            <span className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1">
              <span className="font-semibold text-ink">{title}</span>
              <span className="rounded-full bg-brand-soft px-2.5 py-0.5 text-xs font-semibold text-brand-deep">{t("required")}</span>
            </span>
            <span id={`${id}-body`} className="text-body-sm leading-relaxed text-ink-2">
              {body}
            </span>
            {agreeLabel && <span className="mt-1 text-body-sm font-semibold text-ink">{agreeLabel}</span>}
          </span>
        </label>
      ) : (
        <label htmlFor={id} className={`flex items-start justify-between gap-4 ${disabled ? "cursor-default" : "cursor-pointer"}`}>
          <span className="flex min-w-0 flex-col gap-1">
            <span className="font-semibold text-ink">
              {title}
              <span className="sr-only">
                {" "}
                ({checked ? t("on") : t("off")})
              </span>
            </span>
            <span id={`${id}-body`} className="text-body-sm leading-relaxed text-ink-2">
              {body}
            </span>
          </span>
          {box}
          <span
            aria-hidden
            className={`relative mt-0.5 h-[1.625rem] w-11 shrink-0 rounded-full transition-colors peer-focus-visible:ring-2 peer-focus-visible:ring-ring peer-focus-visible:ring-offset-2 ${checked ? "bg-brand" : "bg-ink-3/75"}`}
          >
            <span className={`absolute top-[3px] size-5 rounded-full bg-white shadow-sm transition-[left] ${checked ? "left-[21px]" : "left-[3px]"}`} />
          </span>
        </label>
      )}
      {!required && !checked && offNote && (
        <p className="mt-2.5 rounded-lg bg-warn-soft px-3 py-2 text-sm leading-relaxed text-ink" data-testid={testId ? `${testId}-off` : undefined}>
          {offNote}
        </p>
      )}
      {more && (
        <details className={`group mt-1 ${required ? "pl-[2.375rem]" : ""}`}>
          <summary className="flex min-h-10 w-fit cursor-pointer list-none items-center text-sm font-medium text-brand underline-offset-4 hover:underline [&::-webkit-details-marker]:hidden">{t("learnMore")}</summary>
          <p className="pb-1 text-sm leading-relaxed text-ink-2">{more}</p>
        </details>
      )}
    </div>
  );
}
