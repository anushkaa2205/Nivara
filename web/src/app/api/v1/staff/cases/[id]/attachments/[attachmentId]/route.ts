/**
 * GET /api/v1/staff/cases/{id}/attachments/{attachmentId} (Phase C, task C.6): downloads one document, as a file
 * (never shown inline). Same rule as the complaint (`case.transcript.read`); every download is audited as
 * attachment.view with the id only.
 */
import { record } from "@/core/audit/record";
import { fileResponse, readAttachment } from "@/core/attachments/service";
import { loadCaseResource } from "@/core/cases/resource";
import { route } from "@/lib/route";

export const GET = route({ auth: "staff", action: "case.transcript.read" }, async ({ user, params, authorize }) => {
  const loaded = await loadCaseResource(String(params.id));
  authorize("case.transcript.read", loaded.resource);
  const file = await readAttachment(loaded.caseDoc._id, String(params.attachmentId));
  await record({ actorType: "USER", actorId: user.id, action: "attachment.view", entityType: "case", entityId: String(loaded.caseDoc._id), metadata: { attachmentId: String(params.attachmentId) } });
  return fileResponse(file);
});
