/**
 * Codes, tokens and lookup hashes for complainant accounts (9 Dec 2026). Pure apart from the server secret.
 * Only hashes are stored: a 6-digit e-mail code, a session token and a reset token never reach the database,
 * logs or the audit trail in plain form.
 */
import { createHash, createHmac, randomBytes, randomInt, timingSafeEqual } from "node:crypto";
import { env } from "@/lib/env";

/** E-mail codes: 6 digits, 10 minutes, 5 tries. */
export const CODE_TTL_MIN = 10;
export const CODE_MAX_ATTEMPTS = 5;
/** Reset links: 30 minutes, once. */
export const PERSON_RESET_TTL_MIN = 30;

export function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

/** HMAC of the e-mail address, to find an account without decrypting (same key choice as the phone hash). */
export function emailHash(email: string): string {
  const e = env();
  const key = e.ENCRYPTION_KEYS[e.ENCRYPTION_ACTIVE_KEY];
  return createHmac("sha256", key ?? e.AUTH_SECRET).update(`email:${normaliseEmail(email)}`).digest("hex");
}

export function newCode(): string {
  return String(randomInt(0, 1_000_000)).padStart(6, "0");
}

export function newToken(): string {
  return randomBytes(32).toString("base64url");
}

/** SHA-256 of a code or token (codes are salted with their row's purpose and address hash). */
export function hashSecret(secret: string, salt = ""): string {
  return createHash("sha256").update(`${salt}:${secret}`, "utf8").digest("hex");
}

export function sameHash(a: string, b: string): boolean {
  const x = Buffer.from(a, "hex");
  const y = Buffer.from(b, "hex");
  return x.length === y.length && timingSafeEqual(x, y);
}

export function minutesFrom(now: Date, minutes: number): Date {
  return new Date(now.getTime() + minutes * 60_000);
}
