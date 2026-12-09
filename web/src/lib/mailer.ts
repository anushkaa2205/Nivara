/**
 * Staff e-mail (password reset, account created) through Gmail SMTP with nodemailer (staff accounts, 2 Dec 2026).
 * `SMTP_USER` is the project Gmail address and `SMTP_PASS` its 16-character App Password (never anyone's Gmail
 * password). Nothing here is ever victim content.
 *
 * Without SMTP settings:
 *  - in development and tests the message is written to the git-ignored `web/.mail-output/` folder (the e2e test
 *    reads reset links from there) and the server console prints a one-line notice with the link;
 *  - in production nothing is sent and an error is logged without the link or the address.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import nodemailer from "nodemailer";
import { env } from "@/lib/env";

export interface Mail {
  to: string;
  subject: string;
  text: string;
  html: string;
  /** Development only: printed to the console when SMTP is not set up (the reset link) */
  devNote?: string;
}

export const MAIL_OUTPUT_DIR = resolve(process.cwd(), ".mail-output");

/**
 * Gmail on port 465 (TLS), or on 587 (STARTTLS) when 465 cannot be reached: some networks, campus Wi-Fi among them,
 * block one of the two (9 Dec 2026). Short timeouts, so a blocked port fails in seconds instead of half a minute.
 */
const PORTS = [
  { port: 465, secure: true },
  { port: 587, secure: false, requireTLS: true },
] as const;
const transports = new Map<number, nodemailer.Transporter>();
/** The port that worked last; tried first next time. */
let preferred = 0;

function smtp(i: number): nodemailer.Transporter | null {
  const e = env();
  if (!e.SMTP_USER || !e.SMTP_PASS) return null;
  const p = PORTS[i]!;
  let t = transports.get(i);
  if (!t) {
    t = nodemailer.createTransport({ host: "smtp.gmail.com", ...p, connectionTimeout: 8_000, greetingTimeout: 8_000, socketTimeout: 15_000, auth: { user: e.SMTP_USER, pass: e.SMTP_PASS } });
    transports.set(i, t);
  }
  return t;
}

/** Network errors (the port is blocked or unreachable), as opposed to Gmail refusing the login or the message. */
const NETWORK = new Set(["ESOCKET", "ETIMEDOUT", "ECONNECTION", "ECONNREFUSED", "ECONNRESET", "EDNS"]);

/** Sends one e-mail. Never throws: a failed send is logged (without the address or the content). */
export async function sendMail(mail: Mail): Promise<"sent" | "saved" | "skipped" | "failed"> {
  const e = env();
  if (!smtp(0)) {
    if (e.NODE_ENV === "production") {
      console.error("[mail] not sent: SMTP_USER and SMTP_PASS are not set");
      return "skipped";
    }
    try {
      mkdirSync(MAIL_OUTPUT_DIR, { recursive: true });
      const file = resolve(MAIL_OUTPUT_DIR, `${Date.now()}-${Math.random().toString(36).slice(2, 8)}.json`);
      writeFileSync(file, JSON.stringify({ to: mail.to, subject: mail.subject, text: mail.text, at: new Date().toISOString() }, null, 2), { mode: 0o600 });
    } catch {
      /* the console line below is enough */
    }
    console.info(`[mail] email skipped (no SMTP settings, development): "${mail.subject}"${mail.devNote ? ` ${mail.devNote}` : ""}`);
    return "saved";
  }
  const order = preferred === 0 ? [0, 1] : [1, 0];
  for (const i of order) {
    try {
      await smtp(i)!.sendMail({ from: `"Nivara" <${e.SMTP_USER}>`, to: mail.to, subject: mail.subject, text: mail.text, html: mail.html });
      preferred = i;
      return "sent";
    } catch (err) {
      const code = (err as { code?: string })?.code ?? (err as Error)?.name ?? "unknown";
      console.error(`[mail] send failed on port ${PORTS[i]!.port}: ${code}${code === "EAUTH" ? " (Gmail refused SMTP_USER / SMTP_PASS: use an App Password)" : ""}`);
      if (!NETWORK.has(code)) return "failed"; // the other port would get the same answer
    }
  }
  console.error("[mail] Gmail could not be reached on port 465 or 587. This network may block e-mail; try another network (a phone hotspot).");
  return "failed";
}
