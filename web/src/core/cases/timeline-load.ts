/**
 * Loads a case's activity timeline (Phase C, 9 Dec 2026): reads the audit log, the support decisions and (for
 * staff) the assessments, then builds the timeline with the pure `buildTimeline`. Staff get the names of the staff
 * members it mentions; the person gets no names at all.
 */
import { Types } from "mongoose";
import { db } from "@/lib/db";
import { Assessment, AuditLog, Case, Recommendation, type RiskBand } from "@/models";
import { userNames } from "./dto";
import { buildTimeline, type AuditRow, type TimelineAudience, type TimelineEvent } from "./timeline";

/** Plenty for one case's lifetime; a case with more shows its first this many entries. */
const MAX_ENTRIES = 3000;

export interface TimelineResult {
  events: TimelineEvent[];
  /** Staff only: id → name for every staff member the events mention (actors, counsellors) */
  people: Record<string, string>;
}

const toRow = (r: { _id: unknown; createdAt?: unknown; actorType: string; actorId?: string | null; action: string; metadata?: unknown }): AuditRow => ({
  id: String(r._id),
  at: new Date(r.createdAt as Date),
  actorType: r.actorType,
  actorId: r.actorId ?? null,
  action: r.action,
  metadata: (r.metadata as Record<string, unknown> | null) ?? null,
});

export async function loadTimeline(caseId: string, audience: TimelineAudience): Promise<TimelineResult> {
  await db();
  const id = new Types.ObjectId(caseId);
  const c = await Case.findById(id).select("createdAt complaintAt").lean();
  if (!c) return { events: [], people: {} };
  const recIds = (await Recommendation.find({ caseId: id }).select("_id").lean()).map((r) => String(r._id));
  const [caseRows, recRows, assessments] = await Promise.all([
    AuditLog.find({ entityType: "case", entityId: caseId }).sort({ createdAt: 1 }).limit(MAX_ENTRIES).select("actorType actorId action metadata createdAt").lean(),
    recIds.length ? AuditLog.find({ entityType: "recommendation", entityId: { $in: recIds }, action: "recommendation.decide" }).sort({ createdAt: 1 }).select("actorType actorId action metadata createdAt").lean() : [],
    audience === "STAFF" ? Assessment.find({ caseId: id }).sort({ createdAt: 1 }).limit(MAX_ENTRIES).select("band createdAt").lean() : [],
  ]);
  const audit = [...caseRows, ...recRows].map(toRow).sort((a, b) => a.at.getTime() - b.at.getTime());
  const events = buildTimeline(
    {
      caseId,
      caseCreatedAt: new Date(c.createdAt as Date),
      registeredAt: c.complaintAt ? new Date(c.complaintAt) : null,
      audit,
      assessments: assessments.map((a) => ({ id: String(a._id), at: new Date(a.createdAt as Date), band: a.band as RiskBand })),
    },
    audience,
  );
  if (audience !== "STAFF") return { events, people: {} };
  const ids = events.flatMap((e) => [e.actor.kind === "STAFF" ? e.actor.id : null, ...(e.kind === "ASSIGNED" || e.kind === "REASSIGNED" || e.kind === "UNASSIGNED" ? [e.from, e.to] : [])]);
  const names = await userNames(ids.filter((x): x is string => !!x && /^[a-f0-9]{24}$/.test(x)));
  return { events, people: Object.fromEntries(names) };
}
