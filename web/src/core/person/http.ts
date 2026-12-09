/**
 * Route helpers for the complainant account API (9 Dec 2026): per-visitor limits, the signed-in person, and the
 * replies that set or clear the session cookie.
 */
import type { NextRequest } from "next/server";
import type { VictimLang } from "@/contracts/interaction";
import { localeCookie } from "@/i18n/locale";
import { ApiError } from "@/lib/problem";
import { clientIp, type Limit } from "@/lib/ratelimit";
import { clearSessionCookie, createSession, isSecure, personFromRequest, sessionCookie, type PersonSessionInfo } from "./session";

export const PERSON_LIMITS = {
  /** Help assistant questions, per visitor (9 Dec 2026): each may call the model */
  assistant: { limit: 20, windowMs: 10 * 60_000 },
  /** Sign-up codes sent, per visitor */
  signUp: { limit: 5, windowMs: 15 * 60_000 },
  /** Code checks, per visitor (each code also allows only 5 tries) */
  verify: { limit: 15, windowMs: 15 * 60_000 },
  /** Sign-in attempts, per visitor */
  signIn: { limit: 10, windowMs: 60_000 },
  /** Forgot password, per visitor and per address */
  forgot: { limit: 5, windowMs: 15 * 60_000 },
  /** Everything else, per visitor */
  other: { limit: 120, windowMs: 60_000 },
} as const satisfies Record<string, Limit>;

export function personLimit(name: keyof typeof PERSON_LIMITS) {
  return { limit: PERSON_LIMITS[name], key: (req: NextRequest) => `person-${name}:${clientIp(req.headers)}` };
}

export async function requirePerson(req: NextRequest): Promise<PersonSessionInfo> {
  const p = await personFromRequest(req);
  if (!p) throw new ApiError("UNAUTHENTICATED", "Please sign in again");
  return p;
}

/** A reply that signs the person in on this browser (and switches the site to their language). */
export async function signedIn(req: NextRequest, accountId: string, language: VictimLang, body: unknown = { ok: true }): Promise<Response> {
  const token = await createSession(accountId);
  const res = Response.json(body, { headers: { "cache-control": "no-store" } });
  res.headers.append("set-cookie", sessionCookie(token, isSecure(req)));
  res.headers.append("set-cookie", localeCookie(language));
  return res;
}

export function signedOut(req: NextRequest, body: unknown = { ok: true }): Response {
  const res = Response.json(body, { headers: { "cache-control": "no-store" } });
  res.headers.append("set-cookie", clearSessionCookie(isSecure(req)));
  return res;
}
