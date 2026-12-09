/**
 * POST /api/v1/integration/interactions/{id}/attachments (Phase C, task C.6, API_CONTRACTS §6.6): one photo or PDF
 * the person adds to their complaint, as multipart `file`. 201 `{ attachmentId, mime, bytes }`. Only while the
 * interaction is active (a calling system sends documents before ending it, as the portal does), at most 3 per case,
 * 2 MB each, the content checked by its bytes. The same file sent again returns the stored one (200). Stored
 * encrypted on the case; never analysed.
 */
import { addAttachment, fileFromForm } from "@/core/attachments/service";
import { loadOwned } from "@/core/integration/owned";
import { ApiError } from "@/lib/problem";
import { route } from "@/lib/route";

export const POST = route({ auth: "api", scope: "interactions:write" }, async ({ req, client, params }) => {
  const own = await loadOwned(String(params.id), client.id);
  if (own.status !== "ACTIVE") throw new ApiError("INTERACTION_ENDED");
  const file = await fileFromForm(req);
  const saved = await addAttachment({ caseId: own.caseId, interactionId: own.id }, file, { type: "API_CLIENT", id: client.id });
  return Response.json({ attachmentId: saved.attachmentId, mime: saved.mime, bytes: saved.bytes }, { status: saved.duplicate ? 200 : 201 });
});
