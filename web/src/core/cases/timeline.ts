/**
 * Case activity timeline, pure part (Phase C, 9 Dec 2026). Pure: no database, no clock. Inputs in, result out.
 *
 * The timeline is a read view over records that are already append-only, so it can never be edited and never
 * drifts from what really happened:
 *  - the audit log (hash-chained, FR-AUD-03): registration, assignment, stage changes, closing, reopening,
 *    follow-ups, overrides, support decisions, staff opening the case, attachments;
 *  - the assessments: the first one and each change of band (staff only).
 * Audit metadata holds ids and codes only (rule 9), so no event carries case text.
 *
 * Two audiences:
 *  - STAFF: everything, with staff names resolved by the caller.
 *  - COMPLAINANT: registration, the first assignment, stage changes, closing, reopening and the person's own
 *    attachments. No names, no scores, bands, indicators or support reasoning (rule 1), and nothing about who
 *    looked at the case.
 */
import type { CaseStatus, RiskBand } from "@/models/enums";

export const TIMELINE_KINDS = [
  "CASE_CREATED",
  "REGISTERED",
  "ASSESSED",
  "BAND_CHANGED",
  "SAFETY_OVERRIDE",
  "BAND_OVERRIDE",
  "ASSIGNED",
  "REASSIGNED",
  "UNASSIGNED",
  "OPENED",
  "STATUS_CHANGED",
  "SUPPORT_DECIDED",
  "FOLLOW_UP_SCHEDULED",
  "FOLLOW_UP_RESCHEDULED",
  "FOLLOW_UP_DONE",
  "FOLLOW_UP_MISSED",
  "FOLLOW_UP_CANCELLED",
  "NOTE_ADDED",
  "ATTACHMENT_ADDED",
  "CLOSED",
  "REOPENED",
] as const;
export type TimelineKind = (typeof TIMELINE_KINDS)[number];

export type TimelineAudience = "STAFF" | "COMPLAINANT";
export type TimelineActorKind = "SYSTEM" | "STAFF" | "COMPLAINANT";

/** One audit log row, as the loader reads it. */
export interface AuditRow {
  id: string;
  at: Date;
  actorType: string;
  actorId: string | null;
  action: string;
  metadata: Record<string, unknown> | null;
}

export interface AssessmentRow {
  id: string;
  at: Date;
  band: RiskBand;
}

export interface TimelineEvent {
  id: string;
  at: string;
  kind: TimelineKind;
  actor: { kind: TimelineActorKind; id: string | null };
  /** Previous and new value, as codes (a stage, a band) */
  from: string | null;
  to: string | null;
  /** Codes and ids only: a counsellor id, a rule, a reason code, a channel. Never text. */
  detail: Record<string, string | number | boolean>;
}

export interface TimelineInput {
  caseId: string;
  caseCreatedAt: Date;
  /** When the complaint was registered (`complaintAt`), or null for a case that came in another way */
  registeredAt: Date | null;
  audit: readonly AuditRow[];
  assessments: readonly AssessmentRow[];
}

/** Only these kinds are ever shown to the person, and without detail. */
const COMPLAINANT_KINDS: ReadonlySet<TimelineKind> = new Set(["REGISTERED", "ASSIGNED", "STATUS_CHANGED", "CLOSED", "REOPENED", "ATTACHMENT_ADDED"]);

function actorKind(actorType: string): TimelineActorKind {
  if (actorType === "USER") return "STAFF";
  // The portal's own key (API_CLIENT) and a signed-in person (VICTIM_SESSION) both act for the complainant.
  if (actorType === "VICTIM_SESSION" || actorType === "API_CLIENT") return "COMPLAINANT";
  return "SYSTEM";
}

function codes(meta: Record<string, unknown> | null, keys: readonly string[]): Record<string, string | number | boolean> {
  const out: Record<string, string | number | boolean> = {};
  for (const k of keys) {
    const v = meta?.[k];
    if (typeof v === "string" || typeof v === "number" || typeof v === "boolean") out[k] = v;
  }
  return out;
}

const str = (v: unknown): string | null => (typeof v === "string" && v ? v : null);

/** Builds the timeline, oldest first. */
export function buildTimeline(input: TimelineInput, audience: TimelineAudience): TimelineEvent[] {
  const out: TimelineEvent[] = [];
  const push = (e: Omit<TimelineEvent, "at"> & { at: Date }) => out.push({ ...e, at: e.at.toISOString() });

  push({ id: `${input.caseId}:created`, at: input.caseCreatedAt, kind: "CASE_CREATED", actor: { kind: "SYSTEM", id: null }, from: null, to: null, detail: {} });

  let registered = false;
  let held: string | null = null; // who holds the case, to tell an assignment from a reassignment
  const opened = new Set<string>(); // "opened by" once per staff member

  for (const r of input.audit) {
    const actor = { kind: actorKind(r.actorType), id: r.actorId };
    const m = r.metadata;
    const base = { id: r.id, at: r.at, actor, from: null as string | null, to: null as string | null };
    switch (r.action) {
      case "complaint.save":
        if (registered) break; // saving again before submitting is not a second registration
        registered = true;
        push({ ...base, kind: "REGISTERED", detail: codes(m, ["organised"]) });
        break;
      case "case.assign": {
        const to = str(m?.counsellorId);
        push({ ...base, kind: held ? "REASSIGNED" : "ASSIGNED", from: held, to, detail: codes(m, ["rule", "trigger"]) });
        held = to;
        break;
      }
      case "case.unassign":
        push({ ...base, kind: "UNASSIGNED", from: str(m?.counsellorId), detail: codes(m, ["reason"]) });
        held = null;
        break;
      case "case.view":
        if (actor.id && !opened.has(actor.id)) {
          opened.add(actor.id);
          push({ ...base, kind: "OPENED", detail: {} });
        }
        break;
      case "case.stage.auto":
      case "case.update": {
        const from = str(m?.fromStatus);
        const to = str(m?.toStatus);
        if (!to || from === to) break; // an assignment-only change is already in case.assign
        push({ ...base, kind: to === "CLOSED" ? "CLOSED" : "STATUS_CHANGED", from, to, detail: codes(m, ["trigger"]) });
        break;
      }
      case "case.close":
        push({ ...base, kind: "CLOSED", to: "CLOSED", detail: codes(m, ["reason"]) });
        break;
      case "case.reopen":
        push({ ...base, kind: "REOPENED", from: "CLOSED", to: str(m?.toStatus), detail: codes(m, ["reopenCount"]) });
        break;
      case "followup.create":
        push({ ...base, kind: "FOLLOW_UP_SCHEDULED", detail: codes(m, ["followUpId", "channel", "dueAt"]) });
        break;
      case "followup.reschedule":
        push({ ...base, kind: "FOLLOW_UP_RESCHEDULED", from: str(m?.fromDueAt), to: str(m?.toDueAt), detail: codes(m, ["followUpId"]) });
        break;
      case "followup.update": {
        const s = str(m?.status);
        const kind: TimelineKind | null = s === "DONE" ? "FOLLOW_UP_DONE" : s === "CANCELLED" ? "FOLLOW_UP_CANCELLED" : s === "MISSED" ? "FOLLOW_UP_MISSED" : null;
        if (kind) push({ ...base, kind, detail: codes(m, ["followUpId"]) });
        break;
      }
      case "followup.missed":
        push({ ...base, kind: "FOLLOW_UP_MISSED", detail: codes(m, ["followUpId"]) });
        break;
      case "recommendation.decide":
        push({ ...base, kind: "SUPPORT_DECIDED", detail: codes(m, ["decision", "type"]) });
        break;
      case "band.override":
        push({ ...base, kind: "BAND_OVERRIDE", from: str(m?.fromBand), to: str(m?.toBand), detail: {} });
        break;
      case "safety.override":
        push({ ...base, kind: "SAFETY_OVERRIDE", to: str(m?.band), detail: {} });
        break;
      case "note.create":
        push({ ...base, kind: "NOTE_ADDED", detail: {} });
        break;
      case "attachment.add":
        push({ ...base, kind: "ATTACHMENT_ADDED", detail: codes(m, ["attachmentId", "mime", "bytes"]) });
        break;
      default:
        break; // other audit actions (reads, exports) are not case activity
    }
  }

  // Cases registered before registration was audited (or by another route) still show when they were registered.
  if (!registered && input.registeredAt) {
    push({ id: `${input.caseId}:registered`, at: input.registeredAt, kind: "REGISTERED", actor: { kind: "COMPLAINANT", id: null }, from: null, to: null, detail: {} });
  }

  let lastBand: RiskBand | null = null;
  for (const a of input.assessments) {
    if (lastBand === null) push({ id: a.id, at: a.at, kind: "ASSESSED", actor: { kind: "SYSTEM", id: null }, from: null, to: a.band, detail: {} });
    else if (a.band !== lastBand) push({ id: a.id, at: a.at, kind: "BAND_CHANGED", actor: { kind: "SYSTEM", id: null }, from: lastBand, to: a.band, detail: {} });
    lastBand = a.band;
  }

  // Oldest first; equal times keep their order (the sort is stable), creation first.
  out.sort((x, y) => x.at.localeCompare(y.at));
  return audience === "STAFF" ? out : forComplainant(out);
}

/**
 * What the person sees: a few kinds, the first assignment only, no ids, no detail. A portal case exists (and may be
 * assigned) while the person is still writing; to them the case starts when they register it, so registration
 * comes first and anything before it follows straight after, in its own order.
 */
function forComplainant(all: TimelineEvent[]): TimelineEvent[] {
  const reg = all.findIndex((e) => e.kind === "REGISTERED");
  const events = reg > 0 ? [all[reg]!, ...all.slice(0, reg), ...all.slice(reg + 1)] : all;
  const out: TimelineEvent[] = [];
  let assigned = false;
  for (const e of events) {
    if (!COMPLAINANT_KINDS.has(e.kind)) continue;
    if (e.kind === "ASSIGNED") {
      if (assigned) continue;
      assigned = true;
    }
    if (e.kind === "ATTACHMENT_ADDED" && e.actor.kind !== "COMPLAINANT") continue;
    out.push({ id: e.id, at: e.at, kind: e.kind, actor: { kind: e.actor.kind, id: null }, from: e.kind === "STATUS_CHANGED" || e.kind === "REOPENED" ? e.from : null, to: e.kind === "ASSIGNED" ? null : e.to, detail: {} });
  }
  return out;
}

/** The stage names a timeline can carry, for callers that label `from` and `to`. */
export function isStage(v: string | null): v is CaseStatus {
  return v === "NEW" || v === "UNDER_REVIEW" || v === "ACTION_TAKEN" || v === "FOLLOW_UP_SCHEDULED" || v === "CLOSED";
}
