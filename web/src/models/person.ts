/**
 * Complainant accounts (9 Dec 2026). Everything that can identify a person lives on the separate PII connection,
 * next to `subject_identities`, never in the assessment database:
 *  - `person_accounts`: one per complainant. E-mail and profile fields are encrypted; `emailHash` (HMAC) finds an
 *    account without decrypting. `subjectId` is the person's pseudonymous Subject: every case they file uses it,
 *    so staff see one person behind several cases and the contact details stay in one place.
 *  - `person_codes`: 6-digit e-mail codes (sign-up, e-mail change). Only a hash of the code is stored.
 *  - `person_sessions`: signed-in browsers. Only a hash of the session token is stored; a session ends after
 *    15 minutes without activity (`lastSeenAt`), on sign-out, or when the password changes.
 *  - `person_resets`: "forgot password" links. Only a hash of the token is stored; usable once.
 * TTL indexes remove expired codes, sessions and reset links.
 */
import { Schema, type Connection } from "mongoose";
import { piiConnection } from "@/lib/pii-db";
import { ObjectId, base } from "./_shared";
import { VICTIM_LANGS } from "@/contracts/interaction";
import { CALL_TIMES } from "@/contracts/person";


export const PersonAccountSchema = new Schema(
  {
    subjectId: { type: ObjectId, ref: "Subject", required: true, unique: true },
    emailHash: { type: String, required: true, unique: true },
    emailEnc: { type: String, required: true },
    passwordHash: { type: String, required: true, select: false },
    fullNameEnc: { type: String, required: true },
    phoneEnc: { type: String, required: true },
    phoneHash: { type: String, required: true, index: true },
    language: { type: String, enum: VICTIM_LANGS, default: "en" },
    districtCode: { type: String, default: null },
    /** Safe-contact preferences: null means "not said" */
    safeToCall: { type: Boolean, default: null },
    callTime: { type: String, enum: CALL_TIMES, default: "ANY" },
    leaveMessage: { type: Boolean, default: null },
    /** The last optional consent choices (null: never chosen). Never the required agreement. */
    consentDefaults: {
      type: new Schema({ voiceAnalysis: Boolean, shareWithCounsellor: Boolean, followUpContact: Boolean }, { _id: false }),
      default: null,
    },
    /** Sessions that started before this are no longer valid (password change or reset) */
    sessionsValidAfter: { type: Date, default: null },
    lastSignInAt: Date,
  },
  base,
);

export const CODE_PURPOSES = ["SIGNUP", "EMAIL_CHANGE"] as const;
export type CodePurpose = (typeof CODE_PURPOSES)[number];

const PersonCodeSchema = new Schema(
  {
    purpose: { type: String, enum: CODE_PURPOSES, required: true },
    /** The address the code was sent to */
    emailHash: { type: String, required: true },
    codeHash: { type: String, required: true },
    /** Sign-up: the pending account (encrypted JSON). E-mail change: the new address (encrypted). */
    payloadEnc: { type: String, required: true },
    accountId: { type: ObjectId, default: null },
    attempts: { type: Number, default: 0 },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  base,
);
PersonCodeSchema.index({ purpose: 1, emailHash: 1, createdAt: -1 });
PersonCodeSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const PersonSessionSchema = new Schema(
  {
    tokenHash: { type: String, required: true, unique: true },
    accountId: { type: ObjectId, required: true, index: true },
    lastSeenAt: { type: Date, required: true },
    /** lastSeenAt + the idle limit; the TTL index removes the row afterwards */
    expiresAt: { type: Date, required: true },
  },
  base,
);
PersonSessionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

const PersonResetSchema = new Schema(
  {
    accountId: { type: ObjectId, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true },
    expiresAt: { type: Date, required: true },
    usedAt: { type: Date, default: null },
  },
  base,
);
PersonResetSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

/** Registers a model on the PII connection once (hot reload safe), like `SubjectIdentity()`. */
function onPii<T extends Schema>(name: string, schema: T, collection: string) {
  const register = (conn: Connection) => conn.model(name, schema, collection);
  return (): ReturnType<typeof register> => {
    const conn = piiConnection();
    return (conn.models[name] as ReturnType<typeof register> | undefined) ?? register(conn);
  };
}

export const PersonAccount = onPii("PersonAccount", PersonAccountSchema, "person_accounts");
export const PersonCode = onPii("PersonCode", PersonCodeSchema, "person_codes");
export const PersonSession = onPii("PersonSession", PersonSessionSchema, "person_sessions");
export const PersonReset = onPii("PersonReset", PersonResetSchema, "person_resets");
