/**
 * Complainant account contracts (9 Dec 2026). The person's own account: sign-up with an e-mail code, sign-in,
 * password reset, profile and the list of their cases. Never a score, band or indicator (a case shows its status
 * and the support arranged, like the old tracking page).
 */
import { z } from "zod";
import { ComplaintIncident, NATURE_CATEGORIES, Phone } from "./complaint";
import { VictimLang } from "./interaction";
import { CASE_STATUSES, SUPPORT_TYPES } from "@/models/enums";

/** When the person would rather be called (safe-contact preference). */
export const CALL_TIMES = ["ANY", "MORNING", "AFTERNOON", "EVENING"] as const;
export type CallTime = (typeof CALL_TIMES)[number];

const Email = z.string().trim().toLowerCase().max(200).email();
const Password = z.string().min(1).max(128);
const FullName = z.string().trim().min(2).max(100);
const DistrictCode = z.string().regex(/^[A-Z]{2}-[A-Z]{3}$/);
const Code = z.string().trim().regex(/^\d{6}$/);

export const SignUpRequest = z.object({
  fullName: FullName,
  email: Email,
  phone: Phone,
  password: Password,
  language: VictimLang,
  districtCode: DistrictCode,
});
export type SignUpRequest = z.infer<typeof SignUpRequest>;

export const VerifyRequest = z.object({ email: Email, code: Code });
export const SignInRequest = z.object({ email: Email, password: Password });
export const ForgotRequest = z.object({ email: Email });
export const ResetRequest = z.object({ token: z.string().min(20).max(200), password: Password });

/**
 * The person's last optional consent choices (9 Dec 2026). They pre-fill the next complaint's "Before you begin",
 * where the person confirms or changes them; every complaint still records its own consent (FR-CON, EO-3).
 * The required agreement is never remembered: it is ticked by the person on every complaint.
 */
export const ConsentDefaults = z.object({ voiceAnalysis: z.boolean(), shareWithCounsellor: z.boolean(), followUpContact: z.boolean() });
export type ConsentDefaults = z.infer<typeof ConsentDefaults>;

export const ProfileUpdate = z.object({
  fullName: FullName,
  phone: Phone,
  language: VictimLang,
  districtCode: DistrictCode,
  safeToCall: z.boolean().nullable(),
  callTime: z.enum(CALL_TIMES),
  leaveMessage: z.boolean().nullable(),
  /** Left out: unchanged */
  consentDefaults: ConsentDefaults.optional(),
});
export type ProfileUpdate = z.infer<typeof ProfileUpdate>;

export const EmailChangeRequest = z.object({ email: Email, password: Password });
export type EmailChangeRequest = z.infer<typeof EmailChangeRequest>;
export const EmailChangeVerify = z.object({ code: Code });
export const PasswordChange = z.object({ currentPassword: Password, newPassword: Password });

export const Profile = z.object({
  fullName: z.string(),
  email: z.string(),
  phone: z.string(),
  language: VictimLang,
  districtCode: z.string().nullable(),
  safeToCall: z.boolean().nullable(),
  callTime: z.enum(CALL_TIMES),
  leaveMessage: z.boolean().nullable(),
  /** Null until the person has made the choices once */
  consentDefaults: ConsentDefaults.nullable(),
  /** True once a complaint is filed: the phone number can then only be changed by a supervisor */
  phoneLocked: z.boolean(),
  /** When the account was created (ISO) */
  memberSince: z.string(),
});
export type Profile = z.infer<typeof Profile>;

export const MyCase = z.object({
  docketNumber: z.string(),
  status: z.enum(CASE_STATUSES),
  registeredAt: z.string(),
  updatedAt: z.string(),
  support: z.array(z.enum(SUPPORT_TYPES)),
  /** What the person said happened, as the categories they chose on Details (their own answer, never a score) */
  natures: z.array(z.enum(NATURE_CATEGORIES)),
});
export type MyCase = z.infer<typeof MyCase>;

/** One step on the person's own case page (Phase C): what happened and when. No names, ids, scores or reasons. */
export const MyCaseEvent = z.object({
  id: z.string(),
  at: z.string(),
  kind: z.enum(["REGISTERED", "ASSIGNED", "STATUS_CHANGED", "CLOSED", "REOPENED", "ATTACHMENT_ADDED"]),
  by: z.enum(["SYSTEM", "STAFF", "COMPLAINANT"]),
  to: z.enum(CASE_STATUSES).nullable(),
});
export type MyCaseEvent = z.infer<typeof MyCaseEvent>;

/**
 * The complaint as the person registered it (10 Dec 2026), shown back to them on their own case page: their account
 * word for word and the details they confirmed on Review. Their own words and answers only: no draft quotes, no
 * contact details, nothing the module worked out (rule 1).
 */
export const MyComplaint = z.object({ description: z.string(), incident: ComplaintIncident });
export type MyComplaint = z.infer<typeof MyComplaint>;
