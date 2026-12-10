/**
 * `npx tsx scripts/sample-complaints.ts <run|show> --email <complainant e-mail>` (Anushka, 10 Dec 2026).
 *
 * Files three synthetic complaints under one complainant account and takes each to a different stage the way
 * staff would, so My cases shows three trackers:
 *   handpump  →  Closed             (reviewed, police asked to step in, follow-up call done, closed)
 *   wages     →  Follow-up planned  (reviewed, support arranged, a follow-up call booked)
 *   farmpath  →  Being reviewed     (assigned and opened by the counsellor)
 *
 * Everything runs through the module's own services, exactly as the portal relay and the staff routes call them:
 * start + consent, the person's account through the pipeline (safety lexicon always, AI with consent), the organised
 * draft, the confirmed complaint, end; then the supervisor assigns, the counsellor opens it, support is decided,
 * follow-ups are booked and recorded, and the case is closed. Scores, bands and proposals are the module's own (rule 3).
 *
 * - Started with `autoAssign: false` (hasini_allocation.md §8, meant for sample cases), so automatic allocation never
 *   hands them to a real counsellor; the supervisor assigns them to the seeded backup counsellor.
 * - Staff actions are done as the seeded backup accounts (@staff.nivara.test), never a real person's account.
 * - Each step is saved to .seed-output/sample-complaints.json (git-ignored), so a re-run continues where it stopped.
 * - `retime`: the steps run now, then every record they created (case, conversation, messages, assessments,
 *   proposals, follow-ups, notes, audit entries…) is moved to the planned times on 9 Dec 2026, so the trackers read
 *   like a normal day at the helpline. Audit hashes do not include the time, so the audit chain stays valid.
 * Synthetic, calm, non-graphic text; no caste or community (rules 10, 11). Prints dockets, stages and times only:
 * never complaint text, contact details or keys.
 */
import "./load-env";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import mongoose, { Types } from "mongoose";
import { ComplaintSubmission, type ComplaintDraft, type NatureCategory } from "@/contracts/complaint";
import { record } from "@/core/audit/record";
import { manualAssign } from "@/core/allocation/service";
import { addReasonNote, escalateToPolice } from "@/core/cases/oversight";
import { syncCaseStatus } from "@/core/cases/sync-status";
import { draftComplaint, saveComplaint } from "@/core/complaint/service";
import { NOTICE_VERSION } from "@/core/consent/mode";
import { createFollowUp, updateFollowUp } from "@/core/followups/service";
import { endInteraction, giveConsent, startInteraction } from "@/core/interactions/service";
import { summarizeInteraction } from "@/core/interactions/summary";
import { contactForComplaint, linkCaseToPerson, myCase } from "@/core/person/service";
import { emailHash } from "@/core/person/secrets";
import { runPipeline } from "@/core/pipeline/run";
import { caseEventData } from "@/core/pipeline/score";
import { decideRecommendation } from "@/core/referrals/service";
import { parseAuthorization } from "@/core/integration/apikey";
import { db } from "@/lib/db";
import { env } from "@/lib/env";
import { piiConnection, piiDb } from "@/lib/pii-db";
import { queueChannelsFor } from "@/lib/realtime/channels";
import { publish } from "@/lib/realtime/publish";
import { ApiClient, Case, FollowUp, Job, Recommendation, User } from "@/models";
import { PersonAccount } from "@/models/person";

const STATE_FILE = resolve(process.cwd(), ".seed-output/sample-complaints.json");
const IST = (date: string, time: string) => new Date(`${date}T${time}:00+05:30`);

interface Incident {
  when: { choice: "EXACT" | "APPROXIMATE"; date?: string; text?: string };
  where: string;
  who: string;
  nature: NatureCategory[];
  evidence: string;
  context: string;
}
type StepName = "register" | "assign" | "open" | "support" | "followup" | "followupDone" | "close";
interface Sample {
  key: string;
  account: string;
  incident: Incident;
  /** The planned time (IST, 9 Dec 2026 unless stated) of each step, in order. */
  plan: { step: StepName; at: Date }[];
  support?: { prefer: string[]; referral: string; police?: { actionRequested: string; locationHint: string; reason: string } };
  followUp?: { dueAt: Date; outcome?: string };
  closeNote?: string;
}

const DAY = "2026-12-09";
const SAMPLES: Sample[] = [
  {
    key: "handpump",
    account:
      "Since the start of November a few families near the temple road have been stopping my family from filling water at the common handpump in our lane. " +
      "On 2 November my mother went there with two pots and they told her loudly, in front of everyone, that we must use the old well outside the village. " +
      "We spoke to the sarpanch twice but nothing changed. Now we walk almost two kilometres every morning for water, and my mother already has knee pain. " +
      "My neighbour saw what happened that day and is willing to say so. I only want my family to use the handpump like everyone else in the lane.",
    incident: {
      when: { choice: "EXACT", date: "2026-11-02" },
      where: "The common handpump in our lane, near the temple road",
      who: "A few families who live near the temple road",
      nature: ["DENIED_ACCESS", "INSULT_OR_HUMILIATION"],
      evidence: "My neighbour saw it on 2 November and is willing to speak about it.",
      context: "We told the sarpanch twice and nothing changed. We now walk about two kilometres for water every morning.",
    },
    plan: [
      { step: "register", at: IST(DAY, "08:42") },
      { step: "assign", at: IST(DAY, "08:44") },
      { step: "open", at: IST(DAY, "09:20") },
      { step: "support", at: IST(DAY, "11:35") },
      { step: "followup", at: IST(DAY, "11:50") },
      { step: "followupDone", at: IST(DAY, "17:41") },
      { step: "close", at: IST(DAY, "18:05") },
    ],
    support: {
      prefer: [],
      referral: "",
      police: {
        actionRequested: "Visit the lane, speak with the families near the temple road and the sarpanch, and make sure the complainant's family can use the common handpump.",
        locationHint: "Lane near the temple road",
        reason: "Family kept from the common handpump for a month; the sarpanch did not act.",
      },
    },
    followUp: { dueAt: IST(DAY, "17:30"), outcome: "Called the complainant. The family has used the handpump every day since the police visit, with no further trouble." },
    closeNote: "Access to the handpump restored after the police visit; confirmed on the follow-up call. The family knows to call 14566 again if it happens.",
  },
  {
    key: "wages",
    account:
      "I work as a helper with a building contractor at a housing site in Hadapsar. He has not paid my wages for September and October, about 18,000 rupees. " +
      "When I asked for my money on 21 November he shouted at me in front of the other workers, used insulting words about my family, and told me not to come back to the site. " +
      "Two other workers were not paid either. I have the diary where I wrote down every day I worked. " +
      "On 24 November I went to the police chowki, but they said it is a civil matter and did not write down my complaint. I want my wages and I want to be treated with respect.",
    incident: {
      when: { choice: "EXACT", date: "2026-11-21" },
      where: "Housing construction site in Hadapsar",
      who: "The building contractor I work for",
      nature: ["WORK_OR_WAGES", "INSULT_OR_HUMILIATION", "POLICE_DID_NOT_HELP"],
      evidence: "My diary of the days I worked; two other workers who were also not paid.",
      context: "Wages for September and October, about 18,000 rupees, are unpaid. The police chowki did not take my complaint on 24 November.",
    },
    plan: [
      { step: "register", at: IST(DAY, "13:10") },
      { step: "assign", at: IST(DAY, "13:12") },
      { step: "open", at: IST(DAY, "14:02") },
      { step: "support", at: IST(DAY, "16:25") },
      { step: "followup", at: IST(DAY, "16:40") },
    ],
    support: {
      prefer: ["LEGAL_AID", "COUNSELLING", "INFORMATION"],
      referral: "Help the complainant reach the District Legal Services Authority to claim unpaid wages, and explain how to file the complaint the police chowki did not record.",
      police: {
        actionRequested: "Record the complainant's statement about the insult at the work site, which the local chowki did not write down.",
        locationHint: "Hadapsar",
        reason: "Unpaid wages and insults at work; the chowki refused to record the complaint.",
      },
    },
    followUp: { dueAt: IST("2026-12-11", "11:00") },
  },
  {
    key: "farmpath",
    account:
      "Our family has a small farm plot behind the school road. For many years we reached it by the cart path along the canal. " +
      "On 28 November a neighbouring landowner put up a wire fence across the path and broke the small gate we had made. " +
      "Now we cannot take the bullock cart to our field, and the onion crop has to be harvested this month. " +
      "When my father asked him to open the path, he said we have no right to use it and insulted him in front of other farmers. " +
      "We have the 7/12 extract and an old village map that shows the path.",
    incident: {
      when: { choice: "EXACT", date: "2026-11-28" },
      where: "The cart path along the canal to our plot behind the school road",
      who: "A neighbouring landowner",
      nature: ["LAND_OR_PROPERTY_TAKEN", "DAMAGE_TO_PROPERTY", "INSULT_OR_HUMILIATION"],
      evidence: "The 7/12 extract and an old village map that shows the path.",
      context: "The onion crop has to be harvested this month and we cannot reach the field with the cart.",
    },
    plan: [
      { step: "register", at: IST(DAY, "21:48") },
      { step: "assign", at: IST(DAY, "21:50") },
      { step: "open", at: IST(DAY, "22:30") },
    ],
  },
];

// ---- state -------------------------------------------------------------------------------------------------

interface CaseState {
  interactionId?: string;
  caseId?: string;
  docket?: string;
  messageId?: string;
  followUpId?: string;
  /** Real time each step started, for retiming. */
  done: Partial<Record<StepName, string>>;
  retimed?: boolean;
}
type State = Record<string, CaseState>;
const load = (): State => (existsSync(STATE_FILE) ? (JSON.parse(readFileSync(STATE_FILE, "utf8")) as State) : {});
function save(s: State) {
  mkdirSync(resolve(STATE_FILE, ".."), { recursive: true });
  writeFileSync(STATE_FILE, JSON.stringify(s, null, 2), { mode: 0o600 });
}

const ist = (d: Date | string | null | undefined) =>
  d ? new Date(new Date(d).getTime() + 5.5 * 3600e3).toISOString().replace("T", " ").slice(5, 16) : "-";

// ---- people ------------------------------------------------------------------------------------------------

async function staff() {
  const counsellor = await User.findOne({ email: "counsellor@staff.nivara.test", role: "COUNSELLOR", isActive: true }).select("name role districtId").lean();
  const supervisor = await User.findOne({ email: "nhaa-supervisor@staff.nivara.test", role: "NHAA_SUPERVISOR", isActive: true }).select("name role districtId").lean();
  if (!counsellor || !supervisor) throw new Error("the seeded backup counsellor and supervisor are needed (npm run seed)");
  const user = (u: typeof counsellor) => ({ id: String(u!._id), role: u!.role, districtId: u!.districtId ? String(u!.districtId) : null, isOnDuty: true, name: u!.name });
  return { counsellor: user(counsellor), supervisor: user(supervisor) };
}

async function portalClientId(): Promise<string> {
  const parts = parseAuthorization(`ApiKey ${env().PORTAL_API_KEY ?? ""}`);
  const c = parts ? await ApiClient.findOne({ keyPrefix: parts.prefix, isActive: true, isPortal: true }).select("_id").lean() : null;
  if (!c) throw new Error("the portal API client (PORTAL_API_KEY) was not found");
  return String(c._id);
}

// ---- steps -------------------------------------------------------------------------------------------------

async function register(s: Sample, st: CaseState, person: { accountId: string; subjectId: string; districtCode: string; language: "en" | "hi" | "mr" | "ta" | "bn" }, clientId: string) {
  const actor = { type: "API_CLIENT" as const, id: clientId };
  if (!st.interactionId) {
    const started = await startInteraction({ autoAssign: false, channel: "CHATBOT", language: person.language, districtCode: person.districtCode, apiClientId: clientId, externalRef: "portal-text", isPortal: true });
    st.interactionId = started.interactionId;
    st.docket = started.docketNumber;
    await giveConsent(started.interactionId, { noticeVersion: NOTICE_VERSION, language: person.language, textAnalysis: true, voiceAnalysis: false, shareWithCounsellor: true, followUpContact: true, audioRetention: false }, actor);
    await linkCaseToPerson(started.interactionId, person.subjectId);
  }
  if (!st.messageId) {
    const run = await runPipeline({ interactionId: st.interactionId, trigger: "TEXT_MESSAGE", message: { text: s.account, inputMethod: "TEXT", idempotencyKey: `sample-${s.key}-account` } });
    if (!run.messageId) throw new Error("the account was not stored");
    st.messageId = run.messageId;
  }
  const draft: ComplaintDraft = await draftComplaint(st.interactionId, [st.messageId], actor);
  const src = draft.organised ? "ACCOUNT" : "ADDED";
  const submission = ComplaintSubmission.parse({
    complainant: await contactForComplaint(person.accountId),
    narrativeMessageIds: [st.messageId],
    incident: {
      when: { ...s.incident.when, source: src },
      where: { text: s.incident.where, declined: false, source: src },
      who: { text: s.incident.who, source: src },
      nature: { categories: s.incident.nature, source: src },
      evidence: { text: s.incident.evidence, source: src },
      context: { text: s.incident.context, source: src },
    },
    organised: draft.organised,
    attachmentsNotSubmitted: 0,
  });
  await saveComplaint(st.interactionId, submission, actor);
  await endInteraction(st.interactionId, "COMPLETED", actor);
  const summary = await summarizeInteraction(st.interactionId);
  const c = await Case.findOne({ docketNumber: st.docket }).select("_id").lean();
  st.caseId = String(c!._id);
  console.log(`  ${s.key}: registered ${st.docket} (organised draft: ${draft.organised}, staff summary: ${summary})`);
}

async function open(caseId: string, counsellor: { id: string }) {
  // The same as GET /api/v1/staff/cases/{id} for the assigned counsellor (H.2, A.7).
  await record({ actorType: "USER", actorId: counsellor.id, action: "case.view", entityType: "case", entityId: caseId });
  await Case.updateOne({ _id: caseId, assignedCounsellorId: counsellor.id, "assignment.openedAt": null }, { $set: { "assignment.openedAt": new Date() } });
  const moved = await syncCaseStatus(caseId, { trigger: "CASE_OPENED", seenByStaff: true, actor: { type: "USER", id: counsellor.id } });
  await publish(moved.events);
}

async function support(s: Sample, caseId: string, people: Awaited<ReturnType<typeof staff>>) {
  const proposals = await Recommendation.find({ caseId, status: "PROPOSED" }).select("type").lean();
  const pick = s.support!.prefer.map((t) => proposals.find((p) => p.type === t)).find(Boolean);
  if (pick) {
    await decideRecommendation(people.counsellor, String(pick._id), { decision: "APPROVE", referral: { actionRequested: s.support!.referral } });
    console.log(`  ${s.key}: approved the ${pick.type} proposal`);
    return;
  }
  if (!s.support!.police) throw new Error("no proposal to approve and no police step planned");
  await escalateToPolice(people.supervisor.id, caseId, { ...s.support!.police, urgency: "WITHIN_24_H" });
  console.log(`  ${s.key}: supervisor asked the police to step in`);
}

async function close(caseId: string, counsellor: { id: string }, note: string | undefined) {
  // The same as PATCH /api/v1/staff/cases/{id} { status: "CLOSED" } by the assigned counsellor (FR-REC-09, Phase C).
  const c = await Case.findById(caseId);
  if (!c || c.status === "CLOSED") return;
  const from = c.status;
  const needsReason = (c.currentBand === "HIGH" || c.currentBand === "CRITICAL") && !(await FollowUp.exists({ caseId: c._id, status: "SCHEDULED" }));
  c.statusChangedAt = new Date();
  c.status = "CLOSED";
  c.closedAt = new Date();
  c.closedById = new Types.ObjectId(counsellor.id);
  c.waitingSince = new Date();
  await c.save();
  if (needsReason && note) await addReasonNote(caseId, counsellor.id, "CLOSE", note);
  await record({ actorType: "USER", actorId: counsellor.id, action: "case.update", entityType: "case", entityId: caseId, metadata: { fromStatus: from, toStatus: "CLOSED", assignedChanged: false } });
  await publish(queueChannelsFor(c.districtId ? String(c.districtId) : null, c.assignedCounsellorId ? String(c.assignedCounsellorId) : null).map((channel) => ({ channel, event: "case.updated" as const, data: caseEventData(c.toObject()) })));
}

// ---- retime ------------------------------------------------------------------------------------------------

/** Moves every date a step wrote (between its real start and the next step's) to the step's planned time. */
async function retime(s: Sample, st: CaseState, until: Date) {
  const marks = s.plan.filter((p) => st.done[p.step]).map((p) => ({ real: new Date(st.done[p.step]!).getTime(), at: p.at.getTime() }));
  const from = marks[0]!.real - 2000;
  const end = until.getTime();
  const shift = (t: number) => {
    let m = marks[0]!;
    for (const k of marks) if (k.real <= t) m = k;
    return new Date(m.at + Math.max(0, t - m.real));
  };
  const minId = Types.ObjectId.createFromTime(Math.floor(from / 1000));
  const conns = [mongoose.connection, piiConnection()];
  const ids = new Set([st.caseId!, st.interactionId!]);
  const found = new Map<string, { coll: string; conn: number; doc: Record<string, unknown> }>();
  for (let grew = true; grew; ) {
    grew = false;
    for (const [ci, conn] of conns.entries()) {
      for (const { name } of await conn.db!.listCollections({}, { nameOnly: true }).toArray()) {
        if (name.startsWith("system.")) continue;
        for (const doc of await conn.db!.collection(name).find({ _id: { $type: "objectId", $gte: minId } }).toArray()) {
          const key = `${ci}:${name}:${String(doc._id)}`;
          if (found.has(key)) continue;
          const text = JSON.stringify(doc);
          if ([...ids].some((id) => text.includes(id))) {
            found.set(key, { coll: name, conn: ci, doc });
            ids.add(String(doc._id));
            grew = true;
          }
        }
      }
    }
  }
  let changed = 0;
  for (const { coll, conn, doc } of found.values()) {
    const set: Record<string, Date> = {};
    const walk = (v: unknown, path: string) => {
      if (v instanceof Date) {
        if (v.getTime() >= from && v.getTime() <= end) set[path] = shift(v.getTime());
      } else if (Array.isArray(v)) v.forEach((x, i) => walk(x, `${path}.${i}`));
      else if (v && typeof v === "object" && !(v instanceof Types.ObjectId) && !Buffer.isBuffer(v) && (v as { _bsontype?: string })._bsontype === undefined)
        for (const [k, x] of Object.entries(v)) walk(x, path ? `${path}.${k}` : k);
    };
    walk(doc, "");
    if (Object.keys(set).length) {
      await conns[conn]!.db!.collection(coll).updateOne({ _id: doc._id as Types.ObjectId }, { $set: set });
      changed++;
    }
  }
  // The follow-up call's own time is a planned time, not a moment of this run.
  if (st.followUpId && s.followUp) {
    await FollowUp.collection.updateOne({ _id: new Types.ObjectId(st.followUpId) }, { $set: { dueAt: s.followUp.dueAt } });
    await Job.collection.updateMany({ type: "followup.remind", "payload.followUpId": st.followUpId }, { $set: { runAt: s.followUp.dueAt } });
  }
  console.log(`  ${s.key}: moved ${changed} records to their planned times`);
}

// ---- main --------------------------------------------------------------------------------------------------

async function main() {
  const [cmd] = process.argv.slice(2);
  const i = process.argv.indexOf("--email");
  const email = i > 0 ? process.argv[i + 1] : undefined;
  if (!email || (cmd !== "run" && cmd !== "show")) throw new Error("usage: tsx scripts/sample-complaints.ts <run|show> --email <complainant e-mail>");
  await db();
  await piiDb();
  const acct = (await PersonAccount().findOne({ emailHash: emailHash(email) }).select("subjectId language districtCode").lean()) as
    | { _id: Types.ObjectId; subjectId: Types.ObjectId; language: "en"; districtCode: string }
    | null;
  if (!acct) throw new Error("no complainant account with that e-mail");
  const person = { accountId: String(acct._id), subjectId: String(acct.subjectId), districtCode: acct.districtCode, language: acct.language ?? "en" };
  const state = load();

  if (cmd === "run") {
    const people = await staff();
    const clientId = await portalClientId();
    for (const s of SAMPLES) {
      const st = (state[s.key] ??= { done: {} });
      if (st.retimed) continue;
      for (const { step } of s.plan) {
        if (st.done[step]) continue;
        const startedAt = new Date().toISOString();
        if (step === "register") await register(s, st, person, clientId);
        else if (step === "assign") {
          await manualAssign(st.caseId!, people.counsellor.id, people.supervisor.id);
          await addReasonNote(st.caseId!, people.supervisor.id, "ASSIGNMENT", "Assigned to the counsellor on duty for the district queue.");
        } else if (step === "open") await open(st.caseId!, people.counsellor);
        else if (step === "support") await support(s, st.caseId!, people);
        else if (step === "followup") {
          const due = s.followUp!.dueAt.getTime() > Date.now() ? s.followUp!.dueAt : new Date(Date.now() + 10 * 60_000);
          const fu = await createFollowUp(people.counsellor, st.caseId!, { dueAt: due.toISOString(), channel: "VOICE_CALL" });
          st.followUpId = fu.id;
        } else if (step === "followupDone") await updateFollowUp(people.counsellor, st.followUpId!, { status: "DONE", outcomeNote: s.followUp!.outcome });
        else if (step === "close") await close(st.caseId!, people.counsellor, s.closeNote);
        st.done[step] = startedAt;
        save(state);
      }
      await retime(s, st, new Date());
      st.retimed = true;
      save(state);
    }
  }

  for (const s of SAMPLES) {
    const st = state[s.key];
    if (!st?.docket) continue;
    const c = await Case.findById(st.caseId).select("status currentBand").lean();
    const recs = await Recommendation.find({ caseId: st.caseId }).select("type status").lean();
    const mine = await myCase(person.subjectId, st.docket);
    console.log(`${s.key}: ${st.docket} · stage ${c?.status} · staff band ${c?.currentBand ?? "not assessed"} · support ${recs.map((r) => `${r.type}:${r.status}`).join(", ") || "none"}`);
    for (const e of mine?.events ?? []) console.log(`    ${ist(e.at)}  ${e.kind}${(e as { to?: string | null }).to ? ` → ${(e as { to?: string | null }).to}` : ""}`);
  }
}

main()
  .catch((e) => {
    console.error("failed:", (e as Error)?.message ?? "error");
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect().then(() => piiConnection().close()).catch(() => undefined));
