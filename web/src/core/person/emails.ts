/**
 * E-mails to complainants (9 Dec 2026), in the person's language (`messages/*.json`, `person.email`). Neutral on
 * purpose: someone else may read the inbox, so no e-mail names the helpline's subject matter, a case or anyone
 * involved. Codes and links only.
 */
import { createTranslator, type AbstractIntlMessages } from "next-intl";
import type { VictimLang } from "@/contracts/interaction";
import { MESSAGES } from "@/core/i18n/messages";
import type { Mail } from "@/lib/mailer";
import { CODE_TTL_MIN, PERSON_RESET_TTL_MIN } from "./secrets";

function esc(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

/** Untyped on purpose: the typed form over the whole messages file is too deep for the compiler. */
function t(lang: VictimLang): (key: string, values?: Record<string, string | number>) => string {
  const tr = createTranslator({ locale: lang, messages: MESSAGES[lang] as unknown as AbstractIntlMessages }) as unknown as (key: string, values?: Record<string, string | number>) => string;
  return (key, values) => tr(`person.email.${key}`, values);
}

function build(subject: string, lines: string[], link?: { href: string; label: string }): Omit<Mail, "to"> {
  const text = [...lines, ...(link ? ["", link.href] : []), "", "Nivara"].join("\n");
  const html = `${lines.map((l) => `<p>${esc(l)}</p>`).join("\n")}${link ? `\n<p><a href="${esc(link.href)}">${esc(link.label)}</a></p>` : ""}\n<p>Nivara</p>`;
  return { subject, text, html };
}

export function signUpCodeEmail(lang: VictimLang, code: string) {
  const m = t(lang);
  return build(m("codeSubject"), [m("signUpCode", { code }), m("codeExpires", { minutes: CODE_TTL_MIN }), m("ignore")]);
}

export function alreadyRegisteredEmail(lang: VictimLang, signInUrl: string) {
  const m = t(lang);
  return build(m("existsSubject"), [m("exists"), m("ignore")], { href: signInUrl, label: m("signIn") });
}

export function emailChangeCodeEmail(lang: VictimLang, code: string) {
  const m = t(lang);
  return build(m("codeSubject"), [m("changeCode", { code }), m("codeExpires", { minutes: CODE_TTL_MIN }), m("ignore")]);
}

export function emailChangedNotice(lang: VictimLang) {
  const m = t(lang);
  return build(m("changedSubject"), [m("changed")]);
}

export function personResetEmail(lang: VictimLang, link: string) {
  const m = t(lang);
  return build(m("resetSubject"), [m("reset"), m("resetExpires", { minutes: PERSON_RESET_TTL_MIN }), m("ignore")], { href: link, label: m("resetLink") });
}
