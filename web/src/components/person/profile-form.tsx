"use client";

/**
 * The complainant's profile (9 Dec 2026, redesigned the same day). Read first, change on request: each group shows
 * its values as label and value rows in one panel, and "Change" turns only that group into a form (the summary-list
 * pattern of GOV.UK accounts and Google Account). Three groups, with an "On this page" rail on wide screens:
 *  - Your details: name, phone, language, district. The phone number is fixed once a complaint is filed: a
 *    supervisor changes it on request, so a case never loses its contact without a record.
 *  - Safe contact: call or not, best time, message.
 *  - Privacy choices (9 Dec 2026): the optional consent choices a new complaint starts from. The person still sees
 *    and confirms them on every complaint ("Your usual choices"); each complaint records its own consent.
 *  - Sign-in and security: the e-mail address (changed with a code sent to the new address) and the password.
 * Each group saves on its own.
 */
import { KeyRound, Lock, Mail, PhoneCall, ShieldCheck, SlidersHorizontal, UserRound } from "lucide-react";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { normalisePhone } from "@/contracts/complaint";
import { VICTIM_LANGS } from "@/contracts/interaction";
import { CALL_TIMES, type ConsentDefaults, type Profile } from "@/contracts/person";
import type { DistrictOption } from "@/components/portal/consent-fields";
import { setSiteLanguage } from "@/components/ui/language-switcher";
import { passwordFormErrors } from "@/lib/password-form";
import { CodeInput, Notice, send } from "./auth-forms";

type Tri = "yes" | "no" | "unsaid";
const toTri = (v: boolean | null): Tri => (v === null ? "unsaid" : v ? "yes" : "no");
const fromTri = (v: FormDataEntryValue | null): boolean | null => (v === "yes" ? true : v === "no" ? false : null);

type Editing = "details" | "safe" | "privacy" | "email" | "password" | null;
type Card = "details" | "safe" | "privacy";
const CHOICES = ["voiceAnalysis", "shareWithCounsellor", "followUpContact"] as const satisfies readonly (keyof ConsentDefaults)[];
const SECTIONS = [
  { id: "details", icon: UserRound },
  { id: "safe", icon: PhoneCall },
  { id: "privacy", icon: SlidersHorizontal },
  { id: "security", icon: ShieldCheck },
] as const;
type SectionId = (typeof SECTIONS)[number]["id"];

function useErrorText() {
  const t = useTranslations("person.errors");
  return (r: { status: number; data: Record<string, unknown> }) => {
    const code = String(r.data.code ?? "");
    if (code === "EMAIL_NOT_SENT") return t("emailNotSent");
    if (r.status === 0 || r.status >= 500) return t("unavailable");
    if (r.status === 429) return t("tooMany");
    if (r.status === 401 && code === "UNAUTHENTICATED") return t("signedOut");
    if (code === "PHONE_LOCKED") return t("phoneLocked");
    if (code === "EMAIL_IN_USE") return t("emailInUse");
    if (code === "CODE_INVALID") return t("codeInvalid");
    if (code === "VALIDATION_FAILED" && String(r.data.detail ?? "").toLowerCase().includes("password")) return t("passwordWrong");
    return t("check");
  };
}

/** One group: heading and lead on the page, its rows or its form in a single panel. */
function Group({ id, title, lead, action, children, testId }: { id: SectionId; title: string; lead: string; action?: ReactNode; children: ReactNode; testId: string }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-36" data-testid={testId} data-section>
      <div className="flex items-end justify-between gap-4">
        <div className="min-w-0">
          <h2 id={`${id}-title`} className="text-xl font-semibold text-ink">
            {title}
          </h2>
          <p className="mt-1 max-w-prose text-sm leading-relaxed text-ink-2">{lead}</p>
        </div>
        {action}
      </div>
      <div className="mt-4 overflow-hidden rounded-xl border border-line bg-surface">{children}</div>
    </section>
  );
}

/** A label and value row; on phones the label sits above the value. */
function Row({ label, children, hint, action }: { label: string; children: ReactNode; hint?: ReactNode; action?: ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-4 gap-y-1 px-5 py-4 sm:grid-cols-[minmax(8rem,12rem)_minmax(0,1fr)_auto] sm:items-baseline sm:gap-x-6">
      <dt className="col-start-1 row-start-1 text-sm text-ink-2">{label}</dt>
      <dd className="col-span-2 row-start-2 min-w-0 break-words text-body-sm text-ink sm:col-span-1 sm:col-start-2 sm:row-start-1">
        {children}
        {hint && <span className="hint mt-1 block">{hint}</span>}
      </dd>
      {action && <dd className="col-start-2 row-start-1 self-center justify-self-end sm:col-start-3">{action}</dd>}
    </div>
  );
}

const Muted = ({ children }: { children: ReactNode }) => <span className="text-ink-3">{children}</span>;

/** The form footer: actions on a quiet strip, so the panel reads as one object in edit mode too. */
function FormFooter({ children }: { children: ReactNode }) {
  return <div className="flex flex-wrap items-center gap-2 border-t border-line bg-surface-2/50 px-5 py-3">{children}</div>;
}

export function ProfileForm({ initial, districts }: { initial: Profile; districts: DistrictOption[] }) {
  const t = useTranslations("person.profile");
  const names = useTranslations("languageNames");
  const rulesT = useTranslations("person.rules");
  const errorText = useErrorText();
  const [profile, setProfile] = useState(initial);
  const [editing, setEditing] = useState<Editing>(null);
  const [msg, setMsg] = useState<{ card: Card; tone: "ok" | "error"; text: string } | null>(null);
  const [busy, setBusy] = useState<Card | "email" | "password" | null>(null);
  // e-mail change
  const [newEmail, setNewEmail] = useState<string | null>(null);
  const [emailMsg, setEmailMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  // password
  const [pwMsg, setPwMsg] = useState<{ tone: "ok" | "error"; text: string } | null>(null);
  const [pwRules, setPwRules] = useState<string[]>([]);
  // focus goes back to the "Change" button that opened a form once the form has closed (the button is not shown while it is open)
  const returnFocus = useRef<Exclude<Editing, null> | null>(null);
  const [active, setActive] = useState<SectionId>("details");

  const districtName = (code: string | null) => {
    const d = districts.find((x) => x.code === code);
    return d ? `${d.name}, ${d.state}` : null;
  };
  const safeUnset = profile.safeToCall === null && profile.leaveMessage === null;
  const titles: Record<SectionId, string> = { details: t("detailsTitle"), safe: t("safeTitle"), privacy: t("privacyTitle"), security: t("securityTitle") };
  const unset: Record<SectionId, boolean> = { details: !profile.districtCode, safe: safeUnset, privacy: false, security: false };

  // "On this page": the group in the middle of the screen is the current one.
  useEffect(() => {
    const els = Array.from(document.querySelectorAll<HTMLElement>("[data-section]"));
    const io = new IntersectionObserver(
      (entries) => {
        const hit = entries.find((e) => e.isIntersecting);
        if (hit) setActive(hit.target.id as SectionId);
      },
      { rootMargin: "-35% 0px -60% 0px" },
    );
    els.forEach((el) => io.observe(el));
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    if (editing !== null || !returnFocus.current) return;
    document.querySelector<HTMLButtonElement>(`[data-change="${returnFocus.current}"]`)?.focus();
    returnFocus.current = null;
  }, [editing]);

  function open(which: Exclude<Editing, null>) {
    setMsg(null);
    if (which === "email") setEmailMsg(null);
    if (which === "password") {
      setPwMsg(null);
      setPwRules([]);
    }
    setEditing(which);
  }

  function close() {
    returnFocus.current = editing;
    setEditing(null);
  }

  /** Saves the whole profile with this group's changes (the server takes the full profile). */
  async function save(card: Card, change: Partial<Profile>) {
    const next = { ...profile, ...change };
    setBusy(card);
    setMsg(null);
    const r = await send(
      "/api/person/profile",
      {
        fullName: next.fullName,
        phone: next.phone,
        language: next.language,
        districtCode: next.districtCode ?? "",
        safeToCall: next.safeToCall,
        callTime: next.callTime,
        leaveMessage: next.leaveMessage,
        ...(next.consentDefaults ? { consentDefaults: next.consentDefaults } : {}),
      },
      "PUT",
    );
    setBusy(null);
    if (!r.ok) return setMsg({ card, tone: "error", text: errorText(r) });
    const saved = r.data as unknown as Profile;
    const languageChanged = saved.language !== profile.language;
    setProfile(saved);
    setMsg({ card, tone: "ok", text: t("saved") });
    close();
    if (languageChanged) {
      setSiteLanguage(saved.language);
      window.location.reload();
    }
  }

  function saveDetails(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const phone = profile.phoneLocked ? profile.phone : String(f.get("phone") ?? "").trim();
    if (!profile.phoneLocked && !normalisePhone(phone)) return setMsg({ card: "details", tone: "error", text: t("phoneInvalid") });
    void save("details", {
      fullName: String(f.get("fullName") ?? "").trim(),
      phone,
      language: String(f.get("language") ?? profile.language) as Profile["language"],
      districtCode: String(f.get("districtCode") ?? profile.districtCode ?? ""),
    });
  }

  function saveSafe(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void save("safe", { safeToCall: fromTri(f.get("safeToCall")), callTime: String(f.get("callTime") ?? "ANY") as Profile["callTime"], leaveMessage: fromTri(f.get("leaveMessage")) });
  }

  function savePrivacy(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void save("privacy", { consentDefaults: { voiceAnalysis: f.get("voiceAnalysis") === "on", shareWithCounsellor: f.get("shareWithCounsellor") === "on", followUpContact: f.get("followUpContact") === "on" } });
  }

  async function startEmailChange(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const email = String(f.get("email") ?? "").trim();
    setEmailMsg(null);
    setBusy("email");
    const r = await send("/api/person/email", { email, password: String(f.get("password") ?? "") });
    setBusy(null);
    if (!r.ok) return setEmailMsg({ tone: "error", text: errorText(r) });
    setNewEmail(email);
  }

  async function verifyEmail(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const code = String(new FormData(e.currentTarget).get("code") ?? "").replace(/\s/g, "");
    setBusy("email");
    const r = await send("/api/person/email/verify", { code });
    setBusy(null);
    if (!r.ok) return setEmailMsg({ tone: "error", text: errorText(r) });
    setProfile(r.data as unknown as Profile);
    setNewEmail(null);
    setEmailMsg({ tone: "ok", text: t("emailChanged") });
    close();
  }

  async function changePassword(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const form = e.currentTarget;
    const f = new FormData(form);
    const newPassword = String(f.get("newPassword") ?? "");
    const problems = passwordFormErrors(newPassword, String(f.get("confirm") ?? ""), profile.email);
    setPwRules(problems);
    setPwMsg(null);
    if (problems.length) return;
    setBusy("password");
    const r = await send("/api/person/password", { currentPassword: String(f.get("currentPassword") ?? ""), newPassword });
    setBusy(null);
    if (!r.ok) return setPwMsg({ tone: "error", text: errorText(r) });
    form.reset();
    setPwMsg({ tone: "ok", text: t("passwordChanged") });
    close();
  }

  const note = (card: Card) =>
    msg?.card === card && (
      <div className="px-5 pt-4">
        <Notice tone={msg.tone} testId={msg.tone === "ok" ? "profile-saved" : undefined}>
          {msg.text}
        </Notice>
      </div>
    );

  const changeButton = (which: Exclude<Editing, null>, section: string, testId?: string) => (
    <button type="button" onClick={() => open(which)} className="btn btn-quiet btn-sm shrink-0 text-brand" aria-label={t("changeSection", { section })} data-change={which} data-testid={testId}>
      {t("change")}
    </button>
  );

  const triText = (v: boolean | null, no: string) => (v === null ? <Muted>{t("notSaid")}</Muted> : v ? t("yes") : no);

  return (
    <div className="grid grid-cols-1 gap-10 lg:grid-cols-[12rem_minmax(0,1fr)] lg:gap-14">
      <nav aria-label={t("onThisPage")} className="hidden lg:block">
        <div className="sticky top-36">
          <p className="px-3 text-sm font-medium text-ink-3">{t("onThisPage")}</p>
          <ul className="mt-2 flex flex-col gap-0.5">
            {SECTIONS.map(({ id, icon: Icon }) => (
              <li key={id}>
                <a
                  href={`#${id}`}
                  aria-current={active === id ? "location" : undefined}
                  className={`flex items-center gap-2.5 rounded-lg px-3 py-2 text-sm no-underline transition-colors duration-150 ${active === id ? "bg-brand-soft font-medium text-brand-deep" : "text-ink-2 hover:bg-surface-2 hover:text-ink"}`}
                >
                  <Icon className="size-4 shrink-0" aria-hidden />
                  <span className="min-w-0 flex-1">{titles[id]}</span>
                  {unset[id] && (
                    <span className="size-2 shrink-0 rounded-full bg-marigold-deep" title={t("notSet")}>
                      <span className="sr-only">{t("notSet")}</span>
                    </span>
                  )}
                </a>
              </li>
            ))}
          </ul>
        </div>
      </nav>

      <div className="flex min-w-0 flex-col gap-12">
        {/* Your details */}
        <Group id="details" title={t("detailsTitle")} lead={t("detailsLead")} testId="profile-details" action={editing !== "details" && changeButton("details", t("detailsTitle"), "profile-edit")}>
          {editing === "details" ? (
            <form onSubmit={saveDetails} noValidate>
              {note("details")}
              <div className="grid gap-5 p-5 sm:grid-cols-2">
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="label">{t("fullName")}</span>
                  <input name="fullName" defaultValue={profile.fullName} required maxLength={100} autoComplete="name" autoFocus className="field min-h-11" />
                </label>
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="label flex items-center gap-1.5">
                    {t("phone")} {profile.phoneLocked && <Lock className="size-3.5 text-ink-3" aria-hidden />}
                  </span>
                  <input
                    name="phone"
                    type="tel"
                    inputMode="tel"
                    defaultValue={profile.phone}
                    readOnly={profile.phoneLocked}
                    aria-readonly={profile.phoneLocked || undefined}
                    maxLength={20}
                    autoComplete="tel"
                    className={`field num min-h-11 sm:max-w-xs ${profile.phoneLocked ? "bg-surface-2 text-ink-2" : ""}`}
                    data-testid="profile-phone"
                  />
                  <span className="hint">{profile.phoneLocked ? t("phoneLockedHint") : t("phoneHint")}</span>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="label">{t("language")}</span>
                  <select name="language" defaultValue={profile.language} className="field min-h-11">
                    {VICTIM_LANGS.map((l) => (
                      <option key={l} value={l}>
                        {names(l)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="label">{t("district")}</span>
                  <select name="districtCode" defaultValue={profile.districtCode ?? undefined} className="field min-h-11">
                    {districts.map((d) => (
                      <option key={d.code} value={d.code}>
                        {d.name}, {d.state}
                      </option>
                    ))}
                  </select>
                </label>
              </div>
              <FormFooter>
                <button type="submit" disabled={busy === "details"} className="btn btn-primary min-h-11" data-testid="profile-save">
                  {busy === "details" ? t("saving") : t("save")}
                </button>
                <button type="button" onClick={close} className="btn btn-quiet min-h-11">
                  {t("cancel")}
                </button>
              </FormFooter>
            </form>
          ) : (
            <>
              {note("details")}
              <dl className="divide-y divide-line">
                <Row label={t("fullName")}>{profile.fullName}</Row>
                <Row label={t("phone")} hint={profile.phoneLocked ? t("phoneLockedHint") : t("phoneHint")}>
                  <span className="num inline-flex items-center gap-1.5" data-testid="profile-phone-value">
                    {profile.phone}
                    {profile.phoneLocked && <Lock className="size-3.5 text-ink-3" aria-hidden />}
                  </span>
                </Row>
                <Row label={t("language")}>{names(profile.language)}</Row>
                <Row label={t("district")}>{districtName(profile.districtCode) ?? <Muted>{t("notSet")}</Muted>}</Row>
              </dl>
            </>
          )}
        </Group>

        {/* Safe contact */}
        <Group id="safe" title={t("safeTitle")} lead={t("safeLead")} testId="safe-contact" action={editing !== "safe" && changeButton("safe", t("safeTitle"), "safe-edit")}>
          {editing === "safe" ? (
            <form onSubmit={saveSafe} noValidate>
              {note("safe")}
              <div className="grid gap-5 p-5 sm:grid-cols-2">
                <label className="flex flex-col gap-1 sm:col-span-2">
                  <span className="label">{t("safeToCall")}</span>
                  <select name="safeToCall" defaultValue={toTri(profile.safeToCall)} autoFocus className="field min-h-11 sm:max-w-sm">
                    <option value="yes">{t("yes")}</option>
                    <option value="no">{t("noCall")}</option>
                    <option value="unsaid">{t("unsaid")}</option>
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="label">{t("callTime")}</span>
                  <select name="callTime" defaultValue={profile.callTime} className="field min-h-11">
                    {CALL_TIMES.map((c) => (
                      <option key={c} value={c}>
                        {t(`callTimes.${c}`)}
                      </option>
                    ))}
                  </select>
                </label>
                <label className="flex flex-col gap-1">
                  <span className="label">{t("leaveMessage")}</span>
                  <select name="leaveMessage" defaultValue={toTri(profile.leaveMessage)} className="field min-h-11">
                    <option value="yes">{t("yes")}</option>
                    <option value="no">{t("no")}</option>
                    <option value="unsaid">{t("unsaid")}</option>
                  </select>
                </label>
              </div>
              <FormFooter>
                <button type="submit" disabled={busy === "safe"} className="btn btn-primary min-h-11" data-testid="safe-save">
                  {busy === "safe" ? t("saving") : t("save")}
                </button>
                <button type="button" onClick={close} className="btn btn-quiet min-h-11">
                  {t("cancel")}
                </button>
              </FormFooter>
            </form>
          ) : (
            <>
              {note("safe")}
              <dl className="divide-y divide-line">
                <Row label={t("safeToCall")}>{triText(profile.safeToCall, t("noCall"))}</Row>
                <Row label={t("callTime")}>{t(`callTimes.${profile.callTime}`)}</Row>
                <Row label={t("leaveMessage")}>{triText(profile.leaveMessage, t("no"))}</Row>
              </dl>
            </>
          )}
        </Group>

        {/* Privacy choices: what a new complaint starts from */}
        <Group id="privacy" title={t("privacyTitle")} lead={t("privacyLead")} testId="privacy-choices" action={editing !== "privacy" && changeButton("privacy", t("privacyTitle"), "privacy-edit")}>
          {editing === "privacy" ? (
            <form onSubmit={savePrivacy} noValidate>
              {note("privacy")}
              <fieldset className="flex flex-col divide-y divide-line px-5">
                <legend className="sr-only">{t("privacyTitle")}</legend>
                {CHOICES.map((k, i) => (
                  <label key={k} className="flex min-h-14 cursor-pointer items-center justify-between gap-4 py-3">
                    <span className="text-body-sm font-medium text-ink">{t(`choice.${k}`)}</span>
                    <input
                      type="checkbox"
                      role="switch"
                      name={k}
                      defaultChecked={profile.consentDefaults?.[k] ?? false}
                      autoFocus={i === 0}
                      className="size-5 shrink-0 accent-[var(--brand)]"
                      data-testid={`privacy-${k}`}
                    />
                  </label>
                ))}
              </fieldset>
              <FormFooter>
                <button type="submit" disabled={busy === "privacy"} className="btn btn-primary min-h-11" data-testid="privacy-save">
                  {busy === "privacy" ? t("saving") : t("save")}
                </button>
                <button type="button" onClick={close} className="btn btn-quiet min-h-11">
                  {t("cancel")}
                </button>
              </FormFooter>
            </form>
          ) : (
            <>
              {note("privacy")}
              <dl className="divide-y divide-line">
                {CHOICES.map((k) => (
                  <Row key={k} label={t(`choice.${k}`)}>
                    {profile.consentDefaults === null ? <Muted>{t("notChosen")}</Muted> : profile.consentDefaults[k] ? t("on") : t("off")}
                  </Row>
                ))}
              </dl>
            </>
          )}
        </Group>

        {/* Sign-in and security: each row opens its own form under it */}
        <Group id="security" title={t("securityTitle")} lead={t("securityLead")} testId="profile-security">
          <div className="divide-y divide-line">
            <div data-testid="profile-email">
              <dl>
                <Row label={t("emailTitle")} hint={t("emailHint")} action={editing !== "email" && changeButton("email", t("emailTitle"), "email-edit")}>
                  <span className="inline-flex min-w-0 items-center gap-2">
                    <Mail className="size-4 shrink-0 text-ink-3" aria-hidden />
                    <span className="min-w-0 break-all">{profile.email}</span>
                  </span>
                </Row>
              </dl>
              {emailMsg?.tone === "ok" && editing !== "email" && (
                <div className="px-5 pb-4">
                  <Notice tone="ok">{emailMsg.text}</Notice>
                </div>
              )}
              {editing === "email" &&
                (newEmail ? (
                  <form onSubmit={verifyEmail} className="border-t border-line bg-paper/60" noValidate>
                    <div className="flex flex-col gap-4 p-5">
                      <p className="text-sm text-ink-2">{t("emailCodeSent", { email: newEmail })}</p>
                      <label className="flex flex-col gap-1 sm:max-w-xs">
                        <span className="label">{t("code")}</span>
                        <CodeInput className="field num min-h-11 tracking-[0.4em]" />
                      </label>
                      {emailMsg && <Notice tone={emailMsg.tone}>{emailMsg.text}</Notice>}
                    </div>
                    <FormFooter>
                      <button type="submit" disabled={busy === "email"} className="btn btn-primary min-h-11">
                        {t("confirmEmail")}
                      </button>
                      <button
                        type="button"
                        className="btn btn-quiet min-h-11"
                        onClick={() => {
                          setNewEmail(null);
                          close();
                        }}
                      >
                        {t("cancel")}
                      </button>
                    </FormFooter>
                  </form>
                ) : (
                  <form onSubmit={startEmailChange} className="border-t border-line bg-paper/60" noValidate>
                    <div className="grid gap-5 p-5 sm:grid-cols-2">
                      <label className="flex flex-col gap-1">
                        <span className="label">{t("newEmail")}</span>
                        <input name="email" type="email" autoComplete="email" required maxLength={200} autoFocus className="field min-h-11" />
                      </label>
                      <label className="flex flex-col gap-1">
                        <span className="label">{t("passwordToConfirm")}</span>
                        <input name="password" type="password" autoComplete="current-password" required maxLength={128} className="field min-h-11" />
                      </label>
                      {emailMsg && (
                        <div className="sm:col-span-2">
                          <Notice tone={emailMsg.tone}>{emailMsg.text}</Notice>
                        </div>
                      )}
                    </div>
                    <FormFooter>
                      <button type="submit" disabled={busy === "email"} className="btn btn-primary min-h-11">
                        {t("sendCode")}
                      </button>
                      <button type="button" onClick={close} className="btn btn-quiet min-h-11">
                        {t("cancel")}
                      </button>
                    </FormFooter>
                  </form>
                ))}
            </div>

            <div data-testid="profile-password">
              <dl>
              <Row label={t("passwordTitle")} hint={t("passwordLead")} action={editing !== "password" && changeButton("password", t("passwordTitle"), "password-edit")}>
                <span className="inline-flex items-center gap-2">
                  <KeyRound className="size-4 shrink-0 text-ink-3" aria-hidden />
                  <span aria-hidden className="tracking-[0.2em] text-ink-2">
                    ••••••••••
                  </span>
                  <span className="sr-only">{t("passwordSet")}</span>
                </span>
              </Row>
              </dl>
              {pwMsg?.tone === "ok" && editing !== "password" && (
                <div className="px-5 pb-4">
                  <Notice tone="ok">{pwMsg.text}</Notice>
                </div>
              )}
              {editing === "password" && (
                <form onSubmit={changePassword} className="border-t border-line bg-paper/60" noValidate>
                  <div className="grid gap-5 p-5 sm:grid-cols-2">
                    <label className="flex flex-col gap-1 sm:col-span-2 sm:max-w-[calc(50%-0.625rem)]">
                      <span className="label">{t("currentPassword")}</span>
                      <input name="currentPassword" type="password" autoComplete="current-password" required maxLength={128} autoFocus className="field min-h-11" />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="label">{t("newPassword")}</span>
                      <input name="newPassword" type="password" autoComplete="new-password" required maxLength={128} className="field min-h-11" />
                    </label>
                    <label className="flex flex-col gap-1">
                      <span className="label">{t("confirmPassword")}</span>
                      <input name="confirm" type="password" autoComplete="new-password" required maxLength={128} className="field min-h-11" />
                    </label>
                    <span className="hint sm:col-span-2">{t("passwordHint")}</span>
                    {pwRules.length > 0 && (
                      <ul role="alert" className="rounded-xl border border-danger/30 bg-danger-soft px-3 py-2 text-sm text-danger sm:col-span-2">
                        {pwRules.map((k) => (
                          <li key={k}>{rulesT(k as "tooShort")}</li>
                        ))}
                      </ul>
                    )}
                    {pwMsg && (
                      <div className="sm:col-span-2">
                        <Notice tone={pwMsg.tone}>{pwMsg.text}</Notice>
                      </div>
                    )}
                  </div>
                  <FormFooter>
                    <button type="submit" disabled={busy === "password"} className="btn btn-primary min-h-11">
                      {t("changePassword")}
                    </button>
                    <button type="button" onClick={close} className="btn btn-quiet min-h-11">
                      {t("cancel")}
                    </button>
                  </FormFooter>
                </form>
              )}
            </div>
          </div>
        </Group>
      </div>
    </div>
  );
}
