/**
 * GET /api/v1/staff/cases/{id}/timeline (Phase C, 9 Dec 2026): the case's activity, oldest first, for staff who may
 * read the case. Codes, ids and staff names only: never case text (rule 9). Police and welfare cannot read cases
 * (rule 8), so they cannot read this either.
 */
import { loadCaseResource } from "@/core/cases/resource";
import { loadTimeline } from "@/core/cases/timeline-load";
import { route } from "@/lib/route";

export const GET = route({ auth: "staff", action: "case.read" }, async ({ params, authorize }) => {
  const loaded = await loadCaseResource(String(params.id));
  authorize("case.read", loaded.resource);
  return loadTimeline(String(loaded.caseDoc._id), "STAFF");
});
