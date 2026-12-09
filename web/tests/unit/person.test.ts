/** Complainant accounts (9 Dec 2026): codes, hashes, session timing, contracts and the safe "next" address. */
import { describe, expect, it } from "vitest";
import { safeNext } from "@/lib/safe-next";
import { MyCase, MyCaseEvent, ProfileUpdate, SignUpRequest } from "@/contracts/person";
import { CODE_MAX_ATTEMPTS, CODE_TTL_MIN, hashSecret, minutesFrom, newCode, newToken, normaliseEmail, sameHash } from "@/core/person/secrets";
import { IDLE_MS, PING_EVERY_MS, WARN_BEFORE_MS } from "@/core/person/timing";

describe("e-mail codes and tokens", () => {
  it("are 6 digits, live 10 minutes and allow 5 tries", () => {
    for (let i = 0; i < 200; i++) expect(newCode()).toMatch(/^\d{6}$/);
    expect(CODE_TTL_MIN).toBe(10);
    expect(CODE_MAX_ATTEMPTS).toBe(5);
  });

  it("hashes with a salt and compares in constant time", () => {
    const a = hashSecret("123456", "SIGNUP:x");
    expect(a).toMatch(/^[a-f0-9]{64}$/);
    expect(hashSecret("123456", "SIGNUP:y")).not.toBe(a); // the salt matters
    expect(sameHash(a, hashSecret("123456", "SIGNUP:x"))).toBe(true);
    expect(sameHash(a, hashSecret("123457", "SIGNUP:x"))).toBe(false);
    expect(sameHash(a, "abc")).toBe(false);
  });

  it("tokens are long and random", () => {
    const t = newToken();
    expect(t.length).toBeGreaterThanOrEqual(40);
    expect(newToken()).not.toBe(t);
  });

  it("normalises e-mail addresses and adds minutes", () => {
    expect(normaliseEmail("  Asha@Example.COM ")).toBe("asha@example.com");
    expect(minutesFrom(new Date("2026-12-09T00:00:00Z"), 15).toISOString()).toBe("2026-12-09T00:15:00.000Z");
  });
});

describe("session timing", () => {
  it("signs out after 15 minutes of inactivity, warns a minute before, pings at most once a minute", () => {
    expect(IDLE_MS).toBe(15 * 60_000);
    expect(WARN_BEFORE_MS).toBe(60_000);
    expect(PING_EVERY_MS).toBeLessThan(IDLE_MS - WARN_BEFORE_MS);
  });
});

describe("contracts", () => {
  const base = { fullName: "Test Complainant", email: "Test@Example.com", phone: "+91 90000 00001", password: "a-long-pass-1", language: "en", districtCode: "MH-PUN" };

  it("sign-up normalises the e-mail and the phone number", () => {
    const r = SignUpRequest.parse(base);
    expect(r.email).toBe("test@example.com");
    expect(r.phone).toBe("9000000001");
  });

  it("sign-up refuses a bad phone, e-mail, language or district", () => {
    expect(SignUpRequest.safeParse({ ...base, phone: "12345" }).success).toBe(false);
    expect(SignUpRequest.safeParse({ ...base, email: "nope" }).success).toBe(false);
    expect(SignUpRequest.safeParse({ ...base, language: "fr" }).success).toBe(false);
    expect(SignUpRequest.safeParse({ ...base, districtCode: "pune" }).success).toBe(false);
  });

  it("the profile takes the safe-contact preferences, with 'not said' as null", () => {
    const r = ProfileUpdate.parse({ fullName: "A B", phone: "9000000001", language: "hi", districtCode: "MH-PUN", safeToCall: null, callTime: "EVENING", leaveMessage: false });
    expect(r.safeToCall).toBeNull();
    expect(ProfileUpdate.safeParse({ fullName: "A B", phone: "9000000001", language: "hi", districtCode: "MH-PUN", safeToCall: null, callTime: "NIGHT", leaveMessage: false }).success).toBe(false);
  });

  it("a case in My cases carries status, support and the person's own categories, never a score or band", () => {
    expect(Object.keys(MyCase.shape).sort()).toEqual(["docketNumber", "natures", "registeredAt", "status", "support", "updatedAt"]);
  });

  it("a step on the person's case page carries no names, ids of staff, scores or reasons", () => {
    expect(Object.keys(MyCaseEvent.shape).sort()).toEqual(["at", "by", "id", "kind", "to"]);
    expect(MyCaseEvent.safeParse({ id: "x", at: "2026-12-09T10:00:00.000Z", kind: "BAND_CHANGED", by: "SYSTEM", to: null }).success).toBe(false);
  });
});

describe("after sign-in", () => {
  it("only same-site paths are followed", () => {
    expect(safeNext("/start")).toBe("/start");
    expect(safeNext(undefined)).toBe("/account");
    expect(safeNext("https://evil.example")).toBe("/account");
    expect(safeNext("//evil.example")).toBe("/account");
    expect(safeNext("/\\evil.example")).toBe("/account");
  });
});
