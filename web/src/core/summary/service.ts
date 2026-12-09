/**
 * GET /api/v1/staff/me/summary (home summaries, 9 Dec 2026). Counts only: no dockets, names, narrative, indicators
 * or SVI. Counsellors get counts for their own cases; police liaisons get referral counts for their own role and
 * district (rule 8). Every other role is refused.
 */
import mongoose from "mongoose";
import type { MySummary } from "@/contracts/staff";
import { listScope, type PolicyUser } from "@/core/policies/rbac";
import { ForbiddenError } from "@/core/policies/serializers";
import { Case, FollowUp, Recommendation, Referral } from "@/models";
import { counsellorFilters, policeFilters } from "./filters";

const oid = (id: string) => new mongoose.Types.ObjectId(id);

export async function mySummary(user: PolicyUser, now = new Date()): Promise<MySummary> {
  const at = now.toISOString();

  if (user.role === "COUNSELLOR") {
    const scope = listScope(user, "case.list");
    if (scope?.kind !== "own") throw new ForbiddenError();
    const me = oid(scope.userId);
    const caseIds = (await Case.find({ assignedCounsellorId: me }).distinct("_id")) as mongoose.Types.ObjectId[];
    const f = counsellorFilters(me, caseIds, now);
    const [highRisk, approvals, followUpsToday, supportTasks] = await Promise.all([
      Case.countDocuments(f.highRisk),
      Recommendation.countDocuments(f.approvals),
      FollowUp.countDocuments(f.followUpsToday),
      Referral.countDocuments(f.supportTasks),
    ]);
    return { role: "COUNSELLOR", highRisk, approvals, followUpsToday, supportTasks, at };
  }

  if (user.role === "POLICE_LIAISON") {
    if (!user.districtId) return { role: "POLICE_LIAISON", new: 0, inProgress: 0, overdue: 0, at };
    const scope = listScope(user, "referral.list");
    if (scope?.kind !== "district") throw new ForbiddenError();
    const f = policeFilters(oid(scope.districtId), now);
    const [fresh, inProgress, overdue] = await Promise.all([
      Referral.countDocuments(f.new),
      Referral.countDocuments(f.inProgress),
      Referral.countDocuments(f.overdue),
    ]);
    return { role: "POLICE_LIAISON", new: fresh, inProgress, overdue, at };
  }

  throw new ForbiddenError();
}
