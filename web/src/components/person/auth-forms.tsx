"use client";

/**
 * Complainant sign-in, sign-up (with the e-mail code), forgot password and reset password (9 Dec 2026). Calm,
 * plain wording; one card in the middle of the page. Errors never say whether an e-mail address has an account.
 */
import Link from "next/link";
import { useRouter } from "next/navigation";
import { MailCheck } from "lucide-react";
import { useLocale, useTranslations } from "next-intl";
import { useState, type FormEvent, type ReactNode } from "react";
import { toVictimLang, VICTIM_LANGS } from "@/contracts/interaction";
import { normalisePhone } from "@/contracts/complaint";
import type { DistrictOption } from "@/components/portal/consent-fields";
import { DistrictPicker } from "./district-picker";
import { passwordFormErrors } from "@/lib/password-form";
import { safeNext } from "@/lib/safe-next";

/** No answer at all, or the server or its host briefly unavailable: worth one quiet second try. */
const TRANSIENT = new Set([0, 502, 503, 504]);

/**
 * `retry` (10 Dec 2026): for requests that are safe to repeat (sign-in), a dropped connection or a brief 502–504
 * (a server restarting, a cold start) is tried once more after a short pause before the person sees an error.
 */
export async function send(path: string, body?: unknown, method = "POST", retry = false): Promise<{ ok: boolean; status: number; data: Record<string, unknown> }> {
  const once = async () => {
    const res = await fetch(path, { method, headers: body ? { "Content-Type": "application/json" } : {}, body: body ? JSON.stringify(body) : undefined }).catch(() => null);
    if (!res) return { ok: false, status: 0, data: {} };
    return { ok: res.ok, status: res.status, data: (await res.json().catch(() => ({}))) as Record<string, unknown> };
  };
  const first = await once();
  if (!retry || !TRANSIENT.has(first.status)) return first;
  await new Promise((r) => setTimeout(r, 1200));
  return once();
}


/** The form panel (9 Dec 2026): one white panel, the title and lead above the form. */
export function Card({ title, lead, children, footer }: { title: string; lead?: string; children: ReactNode; footer?: ReactNode }) {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-6 px-4 py-10 md:py-14">
      <div className="rounded-xl border border-line bg-surface">
        <div className="px-6 pt-7 md:px-8">
          <h1 className="page-title">{title}</h1>
          {lead && <p className="mt-2 text-body-sm leading-relaxed text-ink-2">{lead}</p>}
        </div>
        <div className="px-6 pb-7 pt-6 md:px-8">{children}</div>
      </div>
      {footer && <div className="flex flex-col items-center gap-2 text-body-sm text-ink-2">{footer}</div>}
    </main>
  );
}

export function Notice({ tone = "info", children, testId }: { tone?: "info" | "error" | "ok"; children: ReactNode; testId?: string }) {
  const cls = tone === "error" ? "border-danger bg-danger-soft font-medium text-danger" : tone === "ok" ? "border-ok bg-ok-soft text-ink" : "border-line bg-surface-2 text-ink";
  return (
    <p role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-3 py-2.5 text-body-sm ${cls}`} data-testid={testId}>
      {children}
    </p>
  );
}

function Field({ label, hint, children }: { label: string; hint?: string; children: ReactNode }) {
  return (
    <label className="flex flex-col gap-1">
      <span className="label">{label}</span>
      {children}
      {hint && <span className="hint">{hint}</span>}
    </label>
  );
}

/**
 * The 6-digit code box. Digits only: browsers sometimes autofill a saved e-mail address into the first empty box
 * on a page, so anything that is not a digit is dropped as it arrives.
 */
export function CodeInput({ testId, className = "field num min-h-11 text-lg tracking-[0.4em]" }: { testId?: string; className?: string }) {
  const [value, setValue] = useState("");
  return (
    <input
      name="code"
      type="text"
      inputMode="numeric"
      autoComplete="one-time-code"
      pattern="[0-9]{6}"
      maxLength={6}
      required
      autoFocus
      value={value}
      onChange={(e) => setValue(e.target.value.replace(/\D/g, "").slice(0, 6))}
      className={className}
      data-testid={testId}
    />
  );
}

function PasswordRules({ items }: { items: string[] }) {
  const t = useTranslations("person.rules");
  if (!items.length) return null;
  return (
    <ul role="alert" className="rounded-lg border border-danger/40 bg-danger-soft px-3 py-2.5 text-body-sm font-medium text-danger" data-testid="form-errors">
      {items.map((k) => (
        <li key={k}>{t(k as "tooShort")}</li>
      ))}
    </ul>
  );
}

/** A server error as one line for the person (never technical). */
function useServerError() {
  const t = useTranslations("person.errors");
  return (r: { status: number; data: Record<string, unknown> }): string => {
    const code = String(r.data.code ?? "");
    if (code === "EMAIL_NOT_SENT") return t("emailNotSent");
    if (r.status === 0 || r.status >= 500) return t("unavailable");
    if (r.status === 429) return t("tooMany");
    if (code === "CODE_INVALID") return t("codeInvalid");
    if (code === "EMAIL_IN_USE") return t("emailInUse");
    if (code === "PHONE_LOCKED") return t("phoneLocked");
    if (code === "RESET_LINK_INVALID") return t("resetInvalid");
    if (code === "UNAUTHENTICATED") return t("wrongPassword");
    return t("check");
  };
}

// --- sign in ---------------------------------------------------------------------------------------

export function SignInForm({ next, notice }: { next?: string; notice?: "expired" | "ended" | "reset" | null }) {
  const t = useTranslations("person.signIn");
  const errorText = useServerError();
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const target = safeNext(next);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError(null);
    const r = await send("/api/person/sign-in", { email: String(f.get("email") ?? ""), password: String(f.get("password") ?? "") }, "POST", true);
    if (!r.ok) {
      setBusy(false);
      return setError(errorText(r));
    }
    window.location.assign(target); // a full load, so the whole site picks up the session and the person's language
  }

  const q = next ? `?next=${encodeURIComponent(target)}` : "";
  return (
    <Card
      title={t("title")}
      lead={t("lead")}
      footer={
        <p>
          {t("noAccount")}{" "}
          <Link href={`/account/sign-up${q}`} className="link font-semibold" data-testid="to-sign-up">
            {t("createAccount")}
          </Link>
        </p>
      }
    >
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate data-testid="person-sign-in">
        {notice && <Notice tone={notice === "reset" ? "ok" : "info"}>{t(`notice.${notice}`)}</Notice>}
        <Field label={t("email")}>
          <input name="email" type="email" autoComplete="email" required autoFocus className="field min-h-11" maxLength={200} />
        </Field>
        <Field label={t("password")}>
          <input name="password" type="password" autoComplete="current-password" required className="field min-h-11" maxLength={128} />
        </Field>
        <Link href="/account/forgot-password" className="link -mt-2 self-end text-body-sm text-ink-2">
          {t("forgot")}
        </Link>
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" disabled={busy} className="btn btn-primary min-h-11 w-full" data-testid="sign-in-submit">
          {busy ? t("busy") : t("submit")}
        </button>
      </form>
    </Card>
  );
}

// --- sign up ---------------------------------------------------------------------------------------

interface SignUpDetails {
  fullName: string;
  email: string;
  phone: string;
  password: string;
  language: string;
  districtCode: string;
}

export function SignUpForm({ districts, next, defaultDistrict }: { districts: DistrictOption[]; next?: string; defaultDistrict: string }) {
  const t = useTranslations("person.signUp");
  const names = useTranslations("languageNames");
  const locale = useLocale();
  const errorText = useServerError();
  const [details, setDetails] = useState<SignUpDetails | null>(null);
  const [rules, setRules] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [resent, setResent] = useState(false);
  const [busy, setBusy] = useState(false);
  const target = safeNext(next);

  async function sendCode(d: SignUpDetails) {
    setBusy(true);
    setError(null);
    const r = await send("/api/person/sign-up", d);
    setBusy(false);
    if (!r.ok) {
      setError(errorText(r));
      return false;
    }
    return true;
  }

  async function submitDetails(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const d: SignUpDetails = {
      fullName: String(f.get("fullName") ?? "").trim(),
      email: String(f.get("email") ?? "").trim(),
      phone: String(f.get("phone") ?? "").trim(),
      password: String(f.get("password") ?? ""),
      language: String(f.get("language") ?? "en"),
      districtCode: String(f.get("districtCode") ?? defaultDistrict),
    };
    const problems = passwordFormErrors(d.password, String(f.get("confirm") ?? ""), d.email);
    if (d.fullName.length < 2) problems.unshift("name");
    if (!/^\S+@\S+\.\S+$/.test(d.email)) problems.unshift("email");
    if (!normalisePhone(d.phone)) problems.unshift("phone");
    setRules(problems);
    if (problems.length) return;
    if (await sendCode(d)) setDetails(d);
  }

  async function submitCode(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!details) return;
    const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\s/g, "");
    setBusy(true);
    setError(null);
    const r = await send("/api/person/sign-up/verify", { email: details.email, code });
    if (!r.ok) {
      setBusy(false);
      return setError(errorText(r));
    }
    window.location.assign(target);
  }

  const q = next ? `?next=${encodeURIComponent(target)}` : "";
  if (details) {
    return (
      <Card title={t("codeTitle")} lead={t("codeLead", { email: details.email })}>
        <form onSubmit={submitCode} className="flex flex-col gap-4" noValidate data-testid="person-verify">
          <span className="grid size-11 place-items-center rounded-full bg-brand-soft text-brand" aria-hidden>
            <MailCheck className="size-5" />
          </span>
          <Field label={t("code")} hint={t("codeHint")}>
            <CodeInput testId="code" />
          </Field>
          {resent && <Notice tone="ok">{t("resent")}</Notice>}
          {error && <Notice tone="error">{error}</Notice>}
          <button type="submit" disabled={busy} className="btn btn-primary min-h-11 w-full" data-testid="verify-submit">
            {busy ? t("busy") : t("verify")}
          </button>
          <div className="flex flex-wrap justify-between gap-2 text-sm">
            <button type="button" className="text-ink-2 underline underline-offset-4" onClick={async () => setResent(await sendCode(details))} disabled={busy}>
              {t("resend")}
            </button>
            <button
              type="button"
              className="text-ink-2 underline underline-offset-4"
              onClick={() => {
                setDetails(null);
                setError(null);
                setResent(false);
              }}
            >
              {t("changeDetails")}
            </button>
          </div>
        </form>
      </Card>
    );
  }

  return (
    <Card
      title={t("title")}
      lead={t("lead")}
      footer={
        <p>
          {t("haveAccount")}{" "}
          <Link href={`/account/sign-in${q}`} className="link font-semibold">
            {t("signIn")}
          </Link>
        </p>
      }
    >
      <form onSubmit={submitDetails} className="flex flex-col gap-4" noValidate data-testid="person-sign-up">
        <Field label={t("fullName")}>
          <input name="fullName" autoComplete="name" required maxLength={100} className="field min-h-11" autoFocus />
        </Field>
        <Field label={t("email")} hint={t("emailHint")}>
          <input name="email" type="email" autoComplete="email" required maxLength={200} className="field min-h-11" />
        </Field>
        <Field label={t("phone")} hint={t("phoneHint")}>
          <input name="phone" type="tel" inputMode="tel" autoComplete="tel" required maxLength={20} placeholder="98765 43210" className="field min-h-11" />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field label={t("language")}>
            <select name="language" defaultValue={toVictimLang(locale)} className="field min-h-11">
              {VICTIM_LANGS.map((l) => (
                <option key={l} value={l}>
                  {names(l)}
                </option>
              ))}
            </select>
          </Field>
          <Field label={t("district")}>
            <DistrictPicker districts={districts} name="districtCode" defaultValue={defaultDistrict} testId="signup-district" />
          </Field>
        </div>
        <Field label={t("password")} hint={t("passwordHint")}>
          <input name="password" type="password" autoComplete="new-password" required maxLength={128} className="field min-h-11" />
        </Field>
        <Field label={t("confirm")}>
          <input name="confirm" type="password" autoComplete="new-password" required maxLength={128} className="field min-h-11" />
        </Field>
        <PasswordRules items={rules} />
        {error && <Notice tone="error">{error}</Notice>}
        <p className="text-xs leading-relaxed text-ink-3">{t("privacy")}</p>
        <button type="submit" disabled={busy} className="btn btn-primary min-h-11 w-full" data-testid="sign-up-submit">
          {busy ? t("busy") : t("submit")}
        </button>
      </form>
    </Card>
  );
}

// --- forgot / reset ------------------------------------------------------------------------------------

export function ForgotForm() {
  const t = useTranslations("person.forgot");
  const errorText = useServerError();
  const [sent, setSent] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const r = await send("/api/person/forgot-password", { email: String(new FormData(e.currentTarget).get("email") ?? "").trim() });
    setBusy(false);
    if (!r.ok) return setError(errorText(r));
    setSent(true);
  }

  return (
    <Card title={t("title")} lead={t("lead")} footer={<Link href="/account/sign-in">{t("back")}</Link>}>
      {sent ? (
        <Notice tone="ok" testId="forgot-sent">
          {t("sent")}
        </Notice>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4" noValidate data-testid="person-forgot">
          <Field label={t("email")}>
            <input name="email" type="email" autoComplete="email" required autoFocus maxLength={200} className="field min-h-11" />
          </Field>
          {error && <Notice tone="error">{error}</Notice>}
          <button type="submit" disabled={busy} className="btn btn-primary min-h-11 w-full">
            {busy ? t("busy") : t("submit")}
          </button>
        </form>
      )}
    </Card>
  );
}

export function ResetForm({ token }: { token: string }) {
  const t = useTranslations("person.reset");
  const router = useRouter();
  const errorText = useServerError();
  const [rules, setRules] = useState<string[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const password = String(f.get("password") ?? "");
    const problems = passwordFormErrors(password, String(f.get("confirm") ?? ""), "");
    setRules(problems);
    if (problems.length) return;
    setBusy(true);
    setError(null);
    const r = await send("/api/person/reset-password", { token, password });
    setBusy(false);
    if (!r.ok) return setError(errorText(r));
    router.replace("/account/sign-in?notice=reset");
  }

  if (!token) {
    return (
      <Card title={t("title")} footer={<Link href="/account/forgot-password">{t("again")}</Link>}>
        <Notice tone="error">{t("missing")}</Notice>
      </Card>
    );
  }
  return (
    <Card title={t("title")} lead={t("lead")} footer={<Link href="/account/forgot-password">{t("again")}</Link>}>
      <form onSubmit={submit} className="flex flex-col gap-4" noValidate data-testid="person-reset">
        <Field label={t("password")} hint={t("passwordHint")}>
          <input name="password" type="password" autoComplete="new-password" required autoFocus maxLength={128} className="field min-h-11" />
        </Field>
        <Field label={t("confirm")}>
          <input name="confirm" type="password" autoComplete="new-password" required maxLength={128} className="field min-h-11" />
        </Field>
        <PasswordRules items={rules} />
        {error && <Notice tone="error">{error}</Notice>}
        <button type="submit" disabled={busy} className="btn btn-primary min-h-11 w-full">
          {busy ? t("busy") : t("submit")}
        </button>
      </form>
    </Card>
  );
}
