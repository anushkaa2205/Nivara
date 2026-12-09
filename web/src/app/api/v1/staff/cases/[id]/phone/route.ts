/**
 * PUT /api/v1/staff/cases/{id}/phone (9 Dec 2026). Once a complaint is filed the person cannot change their phone
 * number themselves; a supervisor does it at their request, with a reason. The change applies to the person's
 * account (all their cases), leaves a note on this case and is audited (never the number itself).
 */
import { z } from "zod";
import { Phone } from "@/contracts/complaint";
import { loadCaseResource } from "@/core/cases/resource";
import { supervisorChangePhone } from "@/core/person/service";
import { ApiError } from "@/lib/problem";
import { route } from "@/lib/route";

const Body = z.object({ phone: Phone, reason: z.string().trim().min(3).max(300) });

export const PUT = route({ auth: "staff", action: "case.oversee", body: Body }, async ({ user, params, body, authorize }) => {
  const loaded = await loadCaseResource(String(params.id));
  authorize("case.oversee", loaded.resource);
  authorize("identity.read", loaded.resource);
  if (!loaded.caseDoc.subjectId) throw new ApiError("NOT_FOUND");
  await supervisorChangePhone(String(loaded.caseDoc._id), loaded.caseDoc.subjectId, body.phone, user, body.reason);
  return { ok: true };
});
