/**
 * GET /api/v1/staff/cases/{id}/attachments (Phase C, task C.6): the documents the person added to their complaint
 * (name, type, size, when). They are part of the person's own account, so they follow the complaint's rule exactly
 * (`case.transcript.read`: counsellors need the person's sharing consent; police and welfare never, rule 8).
 */
import { listAttachments } from "@/core/attachments/service";
import { loadCaseResource } from "@/core/cases/resource";
import { route } from "@/lib/route";

export const GET = route({ auth: "staff", action: "case.transcript.read" }, async ({ params, authorize }) => {
  const loaded = await loadCaseResource(String(params.id));
  authorize("case.transcript.read", loaded.resource);
  return { items: await listAttachments(loaded.caseDoc._id) };
});
