/**
 * Complainant sessions (9 Dec 2026). Kept apart from staff sign-in (Auth.js): a different cookie, a different
 * store, and leaving the staff area never touches it.
 *  - The cookie is a browser-session cookie (no Max-Age), so closing the browser ends it.
 *  - A session ends after 15 minutes without activity. Every signed-in request and the page's activity pings move
 *    `lastSeenAt` on; the page warns one minute before and signs out at the limit.
 *  - Changing or resetting the password ends every other session (`sessionsValidAfter`).
 * Only the SHA-256 of the token is stored.
 */
import { cookies } from "next/headers";
import type { NextRequest } from "next/server";
import { cache } from "react";
import { piiDb } from "@/lib/pii-db";
import { PersonAccount, PersonSession } from "@/models/person";
import { hashSecret, newToken } from "./secrets";
import { IDLE_MS } from "./timing";

export { IDLE_MS } from "./timing";

export const PERSON_COOKIE = "nivara_person";
/** `lastSeenAt` is written at most this often. */
const TOUCH_EVERY_MS = 20_000;

const tokenHash = (token: string) => hashSecret(token, "person-session");

export function sessionCookie(token: string, secure: boolean): string {
  return `${PERSON_COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

export function clearSessionCookie(secure: boolean): string {
  return `${PERSON_COOKIE}=; Path=/; Max-Age=0; HttpOnly; SameSite=Lax${secure ? "; Secure" : ""}`;
}

export const isSecure = (req: NextRequest) => req.nextUrl.protocol === "https:";

export async function createSession(accountId: string, now = new Date()): Promise<string> {
  await piiDb();
  const token = newToken();
  await PersonSession().create({ tokenHash: tokenHash(token), accountId, lastSeenAt: now, expiresAt: new Date(now.getTime() + IDLE_MS) });
  return token;
}

export async function endSession(token: string | undefined): Promise<void> {
  if (!token) return;
  await piiDb();
  await PersonSession().deleteOne({ tokenHash: tokenHash(token) });
}

export interface PersonSessionInfo {
  accountId: string;
  subjectId: string;
  /** When the session expires if nothing else happens */
  idleUntil: Date;
}

/** The signed-in person for this token, or null (unknown, idle too long, or ended by a password change). */
export async function sessionFor(token: string | undefined, now = new Date(), touch = true): Promise<PersonSessionInfo | null> {
  if (!token || token.length > 100) return null;
  await piiDb();
  const s = await PersonSession().findOne({ tokenHash: tokenHash(token) }).lean();
  if (!s) return null;
  if (now.getTime() - new Date(s.lastSeenAt).getTime() > IDLE_MS) {
    await PersonSession().deleteOne({ _id: s._id });
    return null;
  }
  const account = await PersonAccount().findById(s.accountId).select("subjectId sessionsValidAfter").lean();
  if (!account || (account.sessionsValidAfter && new Date(s.createdAt as Date) < new Date(account.sessionsValidAfter))) {
    await PersonSession().deleteOne({ _id: s._id });
    return null;
  }
  let lastSeen = new Date(s.lastSeenAt);
  if (touch && now.getTime() - lastSeen.getTime() > TOUCH_EVERY_MS) {
    lastSeen = now;
    await PersonSession().updateOne({ _id: s._id }, { $set: { lastSeenAt: now, expiresAt: new Date(now.getTime() + IDLE_MS) } });
  }
  return { accountId: String(account._id), subjectId: String(account.subjectId), idleUntil: new Date(lastSeen.getTime() + IDLE_MS) };
}

/** Route handlers: the signed-in person from the request cookie. */
export function personFromRequest(req: NextRequest, touch = true): Promise<PersonSessionInfo | null> {
  return sessionFor(req.cookies.get(PERSON_COOKIE)?.value, new Date(), touch);
}

/** Pages and layouts: the signed-in person, once per request. */
export const currentPerson = cache(async (): Promise<PersonSessionInfo | null> => {
  const jar = await cookies();
  return sessionFor(jar.get(PERSON_COOKIE)?.value);
});

/** Ends every session of an account except, optionally, one token (password change keeps the current browser). */
export async function endOtherSessions(accountId: string, keepToken?: string): Promise<void> {
  await piiDb();
  await PersonSession().deleteMany({ accountId, ...(keepToken ? { tokenHash: { $ne: tokenHash(keepToken) } } : {}) });
}
