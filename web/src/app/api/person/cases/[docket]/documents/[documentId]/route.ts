/**
 * GET /api/person/cases/{docket}/documents/{documentId} (Phase C, task C.6): the signed-in person downloads a
 * document they added to one of their own complaints. Any other case or document is "not found".
 */
import { fileResponse, readAttachment } from "@/core/attachments/service";
import { personLimit, requirePerson } from "@/core/person/http";
import { myCaseId } from "@/core/person/service";
import { ApiError } from "@/lib/problem";
import { route } from "@/lib/route";

export const GET = route({ auth: "public", rateLimit: personLimit("other") }, async ({ req, params }) => {
  const p = await requirePerson(req);
  const caseId = await myCaseId(p.subjectId, decodeURIComponent(String(params.docket)));
  if (!caseId) throw new ApiError("NOT_FOUND");
  return fileResponse(await readAttachment(caseId, String(params.documentId)));
});
