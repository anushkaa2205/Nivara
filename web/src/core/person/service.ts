/**
 * Complainant accounts (9 Dec 2026): sign-up with an e-mail code, sign-in, password reset and change, profile,
 * e-mail change and "My cases". Contact details are stored twice on purpose, both encrypted on the PII
 * connection: on the account (what the person edits) and in `subject_identities` (what staff open with "Show
 * contact details"); every write here keeps the two the same. Codes, tokens, passwords and contact details are
 * never logged or audited.
 */
import { Types } from "mongoose";
import { MyCaseEvent, type ConsentDefaults, type EmailChangeRequest, type MyCase, type MyComplaint, type Profile, type ProfileUpdate, type SignUpRequest } from "@/contracts/person";
import { StoredComplaint, type NatureCategory } from "@/contracts/complaint";
import { DOCKET_PATTERN } from "@/core/cases/docket";
import { isStage } from "@/core/cases/timeline";
import { loadTimeline } from "@/core/cases/timeline-load";
import { toVictimLang, type VictimLang } from "@/contracts/interaction";
import { record } from "@/core/audit/record";
import { listAttachments, type AttachmentInfo } from "@/core/attachments/service";
import { hashPassword, verifyPassword } from "@/core/auth/password";
import { pickConsentDefaults } from "@/core/person/consent-defaults";
import { passwordProblems } from "@/core/auth/policy";
import { phoneHash } from "@/core/complaint/service";
import { ARRANGED_STATUSES, caseStatusView } from "@/core/integration/status";
import { decrypt, encrypt } from "@/core/privacy/crypto";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { sendMail } from "@/lib/mailer";
import { piiDb } from "@/lib/pii-db";
import { ApiError } from "@/lib/problem";
import { Case, CaseNote, District, Interaction, Recommendation, Subject, type CaseStatus, type SupportType } from "@/models";
import { PersonAccount, PersonCode, PersonReset, PersonSession } from "@/models/person";
import { SubjectIdentity } from "@/models/subject-identity";
import { alreadyRegisteredEmail, emailChangeCodeEmail, emailChangedNotice, personResetEmail, signUpCodeEmail } from "./emails";
import { CODE_MAX_ATTEMPTS, CODE_TTL_MIN, PERSON_RESET_TTL_MIN, emailHash, hashSecret, minutesFrom, newCode, newToken, normaliseEmail, sameHash } from "./secrets";

const appUrl = () => env().APP_URL.replace(/\/+$/, "");
const id = (v: unknown) => String(v);
const oid = (v: unknown) => new Types.ObjectId(String(v));

function assertPassword(password: string, email: string) {
  const problems = passwordProblems(password, email);
  if (problems.length) throw new ApiError("VALIDATION_FAILED", `Password ${problems.join("; ")}`, { errors: problems.map((message) => ({ path: "password", message })) });
}

async function assertDistrict(code: string) {
  await db();
  if (!(await District.exists({ code }))) throw new ApiError("VALIDATION_FAILED", "Unknown district", { errors: [{ path: "districtCode", message: "unknown" }] });
}

/** Writes the staff-facing copy of the contact details (`subject_identities`). */
async function syncIdentity(subjectId: unknown, c: { fullName?: string; phone?: string; email?: string }) {
  await piiDb();
  const set: Record<string, string> = {};
  if (c.fullName !== undefined) set.fullNameEnc = encrypt(c.fullName);
  if (c.phone !== undefined) Object.assign(set, { phoneEnc: encrypt(c.phone), phoneHash: phoneHash(c.phone) });
  if (c.email !== undefined) set.emailEnc = encrypt(c.email);
  await SubjectIdentity().updateOne({ _id: oid(subjectId) }, { $set: set }, { upsert: true });
}

// --- codes ----------------------------------------------------------------------------------

async function issueCode(purpose: "SIGNUP" | "EMAIL_CHANGE", email: string, payload: unknown, accountId: string | null, now: Date): Promise<string> {
  await piiDb();
  const eh = emailHash(email);
  await PersonCode().updateMany({ purpose, emailHash: eh, usedAt: null }, { $set: { usedAt: now } }); // earlier codes stop working
  const code = newCode();
  await PersonCode().create({
    purpose,
    emailHash: eh,
    codeHash: hashSecret(code, `${purpose}:${eh}`),
    payloadEnc: encrypt(JSON.stringify(payload)),
    accountId: accountId ? new Types.ObjectId(accountId) : null,
    expiresAt: minutesFrom(now, CODE_TTL_MIN),
  });
  return code;
}

/** Uses a code once. One error for wrong, expired, used or too many tries. Returns the stored payload. */
async function redeemCode<T>(purpose: "SIGNUP" | "EMAIL_CHANGE", filter: { emailHash?: string; accountId?: string }, code: string, now: Date): Promise<T> {
  await piiDb();
  const row = await PersonCode()
    .findOne({ purpose, usedAt: null, expiresAt: { $gt: now }, ...(filter.emailHash ? { emailHash: filter.emailHash } : {}), ...(filter.accountId ? { accountId: filter.accountId } : {}) })
    .sort({ createdAt: -1 })
    .lean();
  if (!row) throw new ApiError("CODE_INVALID");
  if (!sameHash(hashSecret(code, `${purpose}:${row.emailHash}`), row.codeHash)) {
    const attempts = (row.attempts ?? 0) + 1;
    await PersonCode().updateOne({ _id: row._id }, { $set: { attempts, ...(attempts >= CODE_MAX_ATTEMPTS ? { usedAt: now } : {}) } });
    throw new ApiError("CODE_INVALID");
  }
  const claimed = await PersonCode().updateOne({ _id: row._id, usedAt: null }, { $set: { usedAt: now } });
  if (claimed.modifiedCount !== 1) throw new ApiError("CODE_INVALID");
  return JSON.parse(decrypt(row.payloadEnc)) as T;
}

// --- sign-up ----------------------------------------------------------------------------------

interface PendingAccount {
  fullName: string;
  email: string;
  phone: string;
  passwordHash: string;
  language: VictimLang;
  districtCode: string;
}

/**
 * Step 1: checks the details and e-mails a 6-digit code. If the address already has an account, that e-mail says
 * so instead (the page answers the same either way, so nobody learns who has an account).
 */
export async function startSignUp(input: SignUpRequest, now = new Date()): Promise<void> {
  const email = normaliseEmail(input.email);
  assertPassword(input.password, email);
  await assertDistrict(input.districtCode);
  await piiDb();
  if (await PersonAccount().exists({ emailHash: emailHash(email) })) {
    if ((await sendMail({ to: email, ...alreadyRegisteredEmail(input.language, `${appUrl()}/account/sign-in`) })) === "failed") throw new ApiError("EMAIL_NOT_SENT");
    return;
  }
  const pending: PendingAccount = {
    fullName: input.fullName.trim(),
    email,
    phone: input.phone,
    passwordHash: await hashPassword(input.password),
    language: input.language,
    districtCode: input.districtCode,
  };
  const code = await issueCode("SIGNUP", email, pending, null, now);
  // Either path can fail the same way, so a failed send reveals nothing about whether an account exists.
  if ((await sendMail({ to: email, ...signUpCodeEmail(input.language, code), devNote: `sign-up code: ${code}` })) === "failed") throw new ApiError("EMAIL_NOT_SENT");
}

/** Step 2: the right code creates the account. Returns its id (the caller signs the person in). */
export async function verifySignUp(rawEmail: string, code: string, now = new Date()): Promise<{ accountId: string; language: VictimLang }> {
  const email = normaliseEmail(rawEmail);
  const eh = emailHash(email);
  const p = await redeemCode<PendingAccount>("SIGNUP", { emailHash: eh }, code, now);
  await piiDb();
  if (await PersonAccount().exists({ emailHash: eh })) throw new ApiError("EMAIL_IN_USE");
  await db();
  const subject = await Subject.create({});
  let accountId: string;
  try {
    const a = await PersonAccount().create({
      subjectId: subject._id,
      emailHash: eh,
      emailEnc: encrypt(p.email),
      passwordHash: p.passwordHash,
      fullNameEnc: encrypt(p.fullName),
      phoneEnc: encrypt(p.phone),
      phoneHash: phoneHash(p.phone),
      language: p.language,
      districtCode: p.districtCode,
      lastSignInAt: now,
    });
    accountId = id(a._id);
  } catch (err) {
    await Subject.deleteOne({ _id: subject._id });
    if ((err as { code?: number }).code === 11000) throw new ApiError("EMAIL_IN_USE");
    throw err;
  }
  await syncIdentity(subject._id, { fullName: p.fullName, phone: p.phone, email: p.email });
  await record({ actorType: "VICTIM_SESSION", actorId: accountId, action: "person.signUp", entityType: "person", entityId: accountId });
  return { accountId, language: p.language };
}

// --- sign-in and passwords ---------------------------------------------------------------------

export async function signIn(rawEmail: string, password: string, now = new Date()): Promise<{ accountId: string; language: VictimLang }> {
  await piiDb();
  const a = await PersonAccount().findOne({ emailHash: emailHash(rawEmail) }).select("+passwordHash language").lean();
  const ok = await verifyPassword(password, a?.passwordHash); // compares against a dummy hash when there is no account
  if (!a || !ok) throw new ApiError("UNAUTHENTICATED", "The e-mail address or password is not right");
  await PersonAccount().updateOne({ _id: a._id }, { $set: { lastSignInAt: now } });
  await record({ actorType: "VICTIM_SESSION", actorId: id(a._id), action: "person.signIn", entityType: "person", entityId: id(a._id) });
  return { accountId: id(a._id), language: toVictimLang(a.language) };
}

/** "Forgot password". Never throws and answers the same whether or not the account exists. */
export async function requestPersonReset(rawEmail: string, now = new Date()): Promise<void> {
  try {
    await piiDb();
    const a = await PersonAccount().findOne({ emailHash: emailHash(rawEmail) }).select("emailEnc language").lean();
    if (!a) return;
    await PersonReset().updateMany({ accountId: a._id, usedAt: null }, { $set: { usedAt: now } });
    const token = newToken();
    await PersonReset().create({ accountId: a._id, tokenHash: hashSecret(token, "person-reset"), expiresAt: minutesFrom(now, PERSON_RESET_TTL_MIN) });
    const link = `${appUrl()}/account/reset-password?token=${encodeURIComponent(token)}`;
    await sendMail({ to: decrypt(a.emailEnc), ...personResetEmail(toVictimLang(a.language), link), devNote: `reset link: ${link}` });
    await record({ actorType: "VICTIM_SESSION", actorId: id(a._id), action: "person.passwordResetRequested", entityType: "person", entityId: id(a._id) });
  } catch (err) {
    console.error("[person] reset request failed:", (err as { code?: unknown; name?: string })?.code ?? (err as Error)?.name ?? "unknown");
  }
}

/** Uses a reset link once and ends every session of the account. */
export async function resetPersonPassword(token: string, password: string, now = new Date()): Promise<void> {
  await piiDb();
  const row = await PersonReset().findOne({ tokenHash: hashSecret(token, "person-reset") }).lean();
  if (!row || row.usedAt || new Date(row.expiresAt) <= now) throw new ApiError("RESET_LINK_INVALID");
  const a = await PersonAccount().findById(row.accountId).select("emailEnc").lean();
  if (!a) throw new ApiError("RESET_LINK_INVALID");
  assertPassword(password, decrypt(a.emailEnc));
  const claimed = await PersonReset().updateOne({ _id: row._id, usedAt: null }, { $set: { usedAt: now } });
  if (claimed.modifiedCount !== 1) throw new ApiError("RESET_LINK_INVALID");
  await PersonAccount().updateOne({ _id: a._id }, { $set: { passwordHash: await hashPassword(password), sessionsValidAfter: now } });
  await PersonSession().deleteMany({ accountId: a._id });
  await record({ actorType: "VICTIM_SESSION", actorId: id(a._id), action: "person.passwordReset", entityType: "person", entityId: id(a._id) });
}

/** Signed in: changes the password; other browsers are signed out, this one stays. */
export async function changePersonPassword(accountId: string, current: string, next: string): Promise<void> {
  await piiDb();
  const a = await PersonAccount().findById(accountId).select("+passwordHash emailEnc").lean();
  if (!a) throw new ApiError("UNAUTHENTICATED");
  if (!(await verifyPassword(current, a.passwordHash))) throw new ApiError("VALIDATION_FAILED", "The current password is not right", { errors: [{ path: "currentPassword", message: "not right" }] });
  assertPassword(next, decrypt(a.emailEnc));
  await PersonAccount().updateOne({ _id: a._id }, { $set: { passwordHash: await hashPassword(next) } });
  await record({ actorType: "VICTIM_SESSION", actorId: accountId, action: "person.passwordChange", entityType: "person", entityId: accountId });
}

// --- profile ------------------------------------------------------------------------------------

/** A complaint has been filed under this person: the phone number is then fixed (only a supervisor changes it). */
async function hasFiled(subjectId: unknown): Promise<boolean> {
  await db();
  return !!(await Case.exists({ subjectId: oid(subjectId), complaintAt: { $ne: null } }));
}

export async function getProfile(accountId: string): Promise<Profile> {
  await piiDb();
  const a = await PersonAccount().findById(accountId).lean();
  if (!a) throw new ApiError("UNAUTHENTICATED");
  return {
    fullName: decrypt(a.fullNameEnc),
    email: decrypt(a.emailEnc),
    phone: decrypt(a.phoneEnc),
    language: toVictimLang(a.language),
    districtCode: a.districtCode ?? null,
    safeToCall: a.safeToCall ?? null,
    callTime: (a.callTime ?? "ANY") as Profile["callTime"],
    leaveMessage: a.leaveMessage ?? null,
    consentDefaults: a.consentDefaults
      ? { voiceAnalysis: !!a.consentDefaults.voiceAnalysis, shareWithCounsellor: !!a.consentDefaults.shareWithCounsellor, followUpContact: !!a.consentDefaults.followUpContact }
      : null,
    phoneLocked: await hasFiled(a.subjectId),
    memberSince: new Date((a.createdAt as Date | undefined) ?? Date.now()).toISOString(),
  };
}

export async function updateProfile(accountId: string, u: ProfileUpdate): Promise<Profile> {
  await piiDb();
  const a = await PersonAccount().findById(accountId).lean();
  if (!a) throw new ApiError("UNAUTHENTICATED");
  await assertDistrict(u.districtCode);
  const phoneChanged = decrypt(a.phoneEnc) !== u.phone;
  if (phoneChanged && (await hasFiled(a.subjectId))) throw new ApiError("PHONE_LOCKED");
  await PersonAccount().updateOne(
    { _id: a._id },
    {
      $set: {
        fullNameEnc: encrypt(u.fullName.trim()),
        ...(phoneChanged ? { phoneEnc: encrypt(u.phone), phoneHash: phoneHash(u.phone) } : {}),
        language: u.language,
        districtCode: u.districtCode,
        safeToCall: u.safeToCall,
        callTime: u.callTime,
        leaveMessage: u.leaveMessage,
        ...(u.consentDefaults ? { consentDefaults: pickConsentDefaults(u.consentDefaults) } : {}),
      },
    },
  );
  await syncIdentity(a.subjectId, { fullName: u.fullName.trim(), ...(phoneChanged ? { phone: u.phone } : {}) });
  await record({ actorType: "VICTIM_SESSION", actorId: accountId, action: "person.profileUpdate", entityType: "person", entityId: accountId, metadata: { phoneChanged } });
  return getProfile(accountId);
}

/** A complaint started with these choices: they pre-fill the person's next complaint (9 Dec 2026). */
export async function rememberConsent(accountId: string, c: ConsentDefaults): Promise<void> {
  await piiDb();
  await PersonAccount().updateOne({ _id: oid(accountId) }, { $set: { consentDefaults: pickConsentDefaults(c) } });
}

/** E-mail change, step 1: needs the password; the code goes to the new address. */
export async function requestEmailChange(accountId: string, r: EmailChangeRequest, now = new Date()): Promise<void> {
  await piiDb();
  const a = await PersonAccount().findById(accountId).select("+passwordHash emailEnc language").lean();
  if (!a) throw new ApiError("UNAUTHENTICATED");
  if (!(await verifyPassword(r.password, a.passwordHash))) throw new ApiError("VALIDATION_FAILED", "The password is not right", { errors: [{ path: "password", message: "not right" }] });
  const email = normaliseEmail(r.email);
  if (email === normaliseEmail(decrypt(a.emailEnc))) throw new ApiError("VALIDATION_FAILED", "This is already your e-mail address");
  if (await PersonAccount().exists({ emailHash: emailHash(email) })) throw new ApiError("EMAIL_IN_USE");
  const code = await issueCode("EMAIL_CHANGE", email, { email }, accountId, now);
  if ((await sendMail({ to: email, ...emailChangeCodeEmail(toVictimLang(a.language), code), devNote: `e-mail change code: ${code}` })) === "failed") throw new ApiError("EMAIL_NOT_SENT");
}

/** E-mail change, step 2: the code from the new address switches it; the old address gets a short notice. */
export async function verifyEmailChange(accountId: string, code: string, now = new Date()): Promise<Profile> {
  const { email } = await redeemCode<{ email: string }>("EMAIL_CHANGE", { accountId }, code, now);
  await piiDb();
  const a = await PersonAccount().findById(accountId).select("emailEnc language subjectId").lean();
  if (!a) throw new ApiError("UNAUTHENTICATED");
  const old = decrypt(a.emailEnc);
  try {
    await PersonAccount().updateOne({ _id: a._id }, { $set: { emailHash: emailHash(email), emailEnc: encrypt(email) } });
  } catch (err) {
    if ((err as { code?: number }).code === 11000) throw new ApiError("EMAIL_IN_USE");
    throw err;
  }
  await syncIdentity(a.subjectId, { email });
  await sendMail({ to: old, ...emailChangedNotice(toVictimLang(a.language)) });
  await record({ actorType: "VICTIM_SESSION", actorId: accountId, action: "person.emailChange", entityType: "person", entityId: accountId });
  return getProfile(accountId);
}

// --- cases ----------------------------------------------------------------------------------------

/** The person's registered complaints, newest first: status and the support arranged, nothing diagnostic. */
/** The categories the person chose on Details, read from the stored complaint; none if it cannot be read. */
function naturesOf(enc: string | null | undefined): NatureCategory[] {
  return complaintOf(enc)?.incident.nature.categories ?? [];
}

/** The stored complaint, decrypted; null if there is none or it cannot be read. */
function complaintOf(enc: string | null | undefined): StoredComplaint | null {
  if (!enc) return null;
  try {
    const parsed = StoredComplaint.safeParse(JSON.parse(decrypt(enc)));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export async function myCases(subjectId: string): Promise<MyCase[]> {
  await db();
  const cases = await Case.find({ subjectId: oid(subjectId), complaintAt: { $ne: null } }).sort({ complaintAt: -1 }).select("docketNumber status createdAt updatedAt complaintEnc").limit(100).lean();
  if (!cases.length) return [];
  const recs = await Recommendation.find({ caseId: { $in: cases.map((c) => c._id) }, status: { $in: ARRANGED_STATUSES } }).select("caseId type status").lean();
  return cases.map((c) => ({
    ...caseStatusView(
      { docketNumber: c.docketNumber, status: c.status as CaseStatus, createdAt: c.createdAt as Date, updatedAt: c.updatedAt as Date },
      recs.filter((r) => id(r.caseId) === id(c._id)).map((r) => ({ type: r.type as SupportType, status: r.status as string })),
    ),
    natures: naturesOf(c.complaintEnc),
  }));
}

/**
 * One of the person's own complaints with what has happened on it (Phase C, 9 Dec 2026). Only a case on the
 * person's own Subject is found; any other reference number, valid or not, is "not found", so the page never
 * tells a stranger that a case exists. The steps come from the complainant view of the timeline (rule 1: no
 * names, scores, bands, indicators or reasons).
 */
export async function myCase(
  subjectId: string,
  docketNumber: string,
): Promise<(MyCase & { complaint: MyComplaint | null; events: MyCaseEvent[]; documents: AttachmentInfo[] }) | null> {
  if (!DOCKET_PATTERN.test(docketNumber)) return null;
  await db();
  const c = await Case.findOne({ docketNumber, subjectId: oid(subjectId), complaintAt: { $ne: null } }).select("docketNumber status createdAt updatedAt complaintEnc").lean();
  if (!c) return null;
  const [recs, timeline, documents] = await Promise.all([
    Recommendation.find({ caseId: c._id, status: { $in: ARRANGED_STATUSES } }).select("type status").lean(),
    loadTimeline(id(c._id), "COMPLAINANT"),
    listAttachments(c._id),
  ]);
  const view = caseStatusView(
    { docketNumber: c.docketNumber, status: c.status as CaseStatus, createdAt: c.createdAt as Date, updatedAt: c.updatedAt as Date },
    recs.map((r) => ({ type: r.type as SupportType, status: r.status as string })),
  );
  const events = timeline.events.map((e) => MyCaseEvent.parse({ id: e.id, at: e.at, kind: e.kind, by: e.actor.kind, to: isStage(e.to) ? e.to : null }));
  // 10 Dec 2026: the person's own account and answers, shown back to them; never the draft quotes or contact details.
  const stored = complaintOf(c.complaintEnc);
  const complaint = stored ? { description: stored.description, incident: stored.incident } : null;
  return { ...view, natures: stored?.incident.nature.categories ?? [], complaint, events, documents };
}

/** The id of one of the person's own registered complaints, or null (C.6: their document downloads). */
export async function myCaseId(subjectId: string, docketNumber: string): Promise<string | null> {
  if (!DOCKET_PATTERN.test(docketNumber)) return null;
  await db();
  const c = await Case.findOne({ docketNumber, subjectId: oid(subjectId), complaintAt: { $ne: null } }).select("_id").lean();
  return c ? id(c._id) : null;
}

/**
 * A new portal case belongs to the signed-in person: the module created it with a fresh Subject, which is replaced
 * by the person's own so all their cases (and their contact details) share one Subject. The empty Subject goes.
 */
export async function linkCaseToPerson(interactionId: string, subjectId: string): Promise<void> {
  await db();
  const interaction = await Interaction.findById(interactionId).select("caseId subjectId").lean();
  if (!interaction) throw new ApiError("NOT_FOUND");
  if (id(interaction.subjectId) === subjectId) return;
  const old = interaction.subjectId;
  const person = new Types.ObjectId(subjectId);
  await Case.updateOne({ _id: interaction.caseId }, { $set: { subjectId: person } });
  await Interaction.updateMany({ caseId: interaction.caseId }, { $set: { subjectId: person } });
  if (old && !(await Case.exists({ subjectId: old })) && !(await Interaction.exists({ subjectId: old }))) await Subject.deleteOne({ _id: old });
}

/** The contact details a filed complaint carries: always the account's, never what the page sent. */
export async function contactForComplaint(accountId: string): Promise<{ fullName: string; phone: string; email: string }> {
  const p = await getProfile(accountId);
  return { fullName: p.fullName, phone: p.phone, email: p.email };
}

// --- staff ------------------------------------------------------------------------------------------

export interface StaffContactExtras {
  hasAccount: boolean;
  safeToCall: boolean | null;
  callTime: string;
  leaveMessage: boolean | null;
  otherCases: { docketNumber: string; status: CaseStatus }[];
}

/** What staff see beside the contact details: safe-contact preferences and the person's other complaints. */
export async function staffContactExtras(caseId: unknown, subjectId: unknown): Promise<StaffContactExtras> {
  await piiDb();
  const a = await PersonAccount().findOne({ subjectId: oid(subjectId) }).select("safeToCall callTime leaveMessage").lean();
  await db();
  const others = await Case.find({ subjectId: oid(subjectId), _id: { $ne: oid(caseId) }, complaintAt: { $ne: null } }).sort({ complaintAt: -1 }).select("docketNumber status").limit(20).lean();
  return {
    hasAccount: !!a,
    safeToCall: a?.safeToCall ?? null,
    callTime: a?.callTime ?? "ANY",
    leaveMessage: a?.leaveMessage ?? null,
    otherCases: others.map((c) => ({ docketNumber: c.docketNumber, status: c.status as CaseStatus })),
  };
}

/** A supervisor changes the phone number at the person's request (the person cannot once a complaint is filed). */
export async function supervisorChangePhone(caseId: string, subjectId: unknown, phone: string, staff: { id: string }, reason: string): Promise<void> {
  await piiDb();
  await PersonAccount().updateOne({ subjectId: oid(subjectId) }, { $set: { phoneEnc: encrypt(phone), phoneHash: phoneHash(phone) } });
  await syncIdentity(subjectId, { phone });
  await db();
  await CaseNote.create({ caseId, authorId: staff.id, bodyEnc: encrypt(`Contact phone number changed at the person's request. Reason: ${reason}`) });
  await record({ actorType: "USER", actorId: staff.id, action: "person.phoneChange", entityType: "case", entityId: caseId });
}
