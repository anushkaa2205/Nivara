/**
 * POST /api/v1/staff/cases/{id}/reopen (Phase C, 9 Dec 2026): a staff member who may review the case opens a closed
 * case again, with a written reason. Back to "Being reviewed"; recorded on the case timeline (`case.reopen`).
 */
import { CaseReopenRequest } from "@/contracts/staff";
import { caseDetail } from "@/core/cases/detail";
import { reopenCase } from "@/core/cases/reopen";
import { loadCaseResource } from "@/core/cases/resource";
import { route } from "@/lib/route";

export const POST = route({ auth: "staff", action: "case.review", body: CaseReopenRequest }, async ({ user, params, body, authorize }) => {
  const loaded = await loadCaseResource(String(params.id));
  authorize("case.review", loaded.resource);
  authorize("case.read", loaded.resource);
  await reopenCase(String(loaded.caseDoc._id), user.id, body.reason);
  return caseDetail(user, await loadCaseResource(String(loaded.caseDoc._id)));
});
