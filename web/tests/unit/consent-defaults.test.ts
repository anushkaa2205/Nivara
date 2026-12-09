import { describe, expect, it } from "vitest";
import { pickConsentDefaults } from "@/core/person/consent-defaults";

describe("remembered consent choices", () => {
  it("keeps exactly the three optional choices", () => {
    expect(pickConsentDefaults({ voiceAnalysis: true, shareWithCounsellor: false, followUpContact: true })).toEqual({ voiceAnalysis: true, shareWithCounsellor: false, followUpContact: true });
  });

  it("never keeps the required agreement or anything else sent with consent", () => {
    const sent = { noticeVersion: "2026-11-v1", language: "en", textAnalysis: true, audioRetention: true, voiceAnalysis: false, shareWithCounsellor: true, followUpContact: false };
    const kept = pickConsentDefaults(sent);
    expect(Object.keys(kept).sort()).toEqual(["followUpContact", "shareWithCounsellor", "voiceAnalysis"]);
    expect(kept).not.toHaveProperty("textAnalysis");
    expect(kept).not.toHaveProperty("audioRetention");
  });

  it("treats anything but true as off (an optional choice is never switched on for the person)", () => {
    const odd = { voiceAnalysis: "yes", shareWithCounsellor: 1, followUpContact: null } as unknown as Parameters<typeof pickConsentDefaults>[0];
    expect(pickConsentDefaults(odd)).toEqual({ voiceAnalysis: false, shareWithCounsellor: false, followUpContact: false });
  });
});
