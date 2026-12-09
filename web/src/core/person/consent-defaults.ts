/**
 * Remembered consent choices (9 Dec 2026). A person's last optional choices pre-fill their next complaint's
 * "Before you begin", where they confirm or change them; every complaint still records its own consent
 * (FR-CON, EO-3). Pure: no database. Only the three optional choices are ever kept: the required agreement is
 * ticked by the person on every complaint and is never remembered, and nothing else sent with consent is kept.
 */
import type { ConsentDefaults } from "@/contracts/person";

export function pickConsentDefaults(c: ConsentDefaults): ConsentDefaults {
  return { voiceAnalysis: c.voiceAnalysis === true, shareWithCounsellor: c.shareWithCounsellor === true, followUpContact: c.followUpContact === true };
}
