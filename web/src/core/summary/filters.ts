/**
 * Home summaries (9 Dec 2026, docs/superpowers/specs/2026-12-09-home-summaries-design.md). Pure: the database
 * filters behind each count. No database, no clock: the caller passes `now`.
 */
import type { Types } from "mongoose";
import { addDays, indiaDate, indiaMidnight } from "@/core/shifts/times";
import { OPEN_CASE_STATUSES, type ReferralStatus, type RiskBand } from "@/models/enums";

/** Referral statuses that still need someone to act. */
export const OPEN_REFERRAL_STATUSES: readonly ReferralStatus[] = ["PENDING", "ACCEPTED", "IN_PROGRESS"];

/** 00:00 India time at the start of the next India date: "today" ends here, whatever the server's zone. */
export function endOfIndiaDay(now: Date): Date {
  return indiaMidnight(addDays(indiaDate(now), 1));
}

/**
 * A counsellor's four counts. `caseIds` are the counsellor's own cases (A.6b); an empty list stays empty, so a
 * counsellor with no cases counts nothing rather than everything.
 */
export function counsellorFilters(userId: Types.ObjectId, caseIds: Types.ObjectId[], now: Date) {
  return {
    highRisk: { _id: { $in: caseIds }, status: { $in: [...OPEN_CASE_STATUSES] }, currentBand: { $in: ["HIGH", "CRITICAL"] as RiskBand[] } },
    // The same proposals the counsellor's Approvals page lists.
    approvals: { caseId: { $in: caseIds }, status: "PROPOSED" as const },
    // Due before tonight's India midnight, overdue ones included.
    followUpsToday: { assignedToId: userId, status: "SCHEDULED" as const, dueAt: { $lt: endOfIndiaDay(now) } },
    // Internal support tasks (four roles, 4 Dec 2026) still open on the counsellor's cases.
    supportTasks: { caseId: { $in: caseIds }, targetRole: "COUNSELLOR" as const, status: { $in: [...OPEN_REFERRAL_STATUSES] } },
  };
}

/** A police liaison's three counts: their own role's referrals in their own district only (rule 8). */
export function policeFilters(districtId: Types.ObjectId, now: Date) {
  const base = { targetRole: "POLICE_LIAISON" as const, districtId };
  return {
    new: { ...base, status: "PENDING" as const },
    inProgress: { ...base, status: { $in: ["ACCEPTED", "IN_PROGRESS"] as ReferralStatus[] } },
    overdue: { ...base, status: { $in: [...OPEN_REFERRAL_STATUSES] }, dueAt: { $lt: now } },
  };
}
