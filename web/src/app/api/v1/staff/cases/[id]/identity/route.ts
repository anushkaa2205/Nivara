/**
 * GET /api/v1/staff/cases/{id}/identity (task 5.8, NFR-PRI-03, DATABASE §8.2).
 * Supervisors, or the assigned counsellor with the victim's sharing consent.
 * The only read of the PII vault; every read is audited as identity.view.
 * Complainant accounts (9 Dec 2026): also the person's safe-contact preferences (when to call, whether a message
 * may be left), their other registered complaints, and whether this staff member may change the phone number.
 */
import { record } from "@/core/audit/record";
import { loadCaseResource } from "@/core/cases/resource";
import { staffContactExtras } from "@/core/person/service";
import { access } from "@/core/policies/rbac";
import { decrypt } from "@/core/privacy/crypto";
import { piiDb } from "@/lib/pii-db";
import { route } from "@/lib/route";
import { SubjectIdentity } from "@/models/subject-identity";

const open = (v: string | null | undefined) => (v ? decrypt(v) : null);

export const GET = route({ auth: "staff", action: "identity.read" }, async ({ user, params, authorize }) => {
  const loaded = await loadCaseResource(String(params.id));
  authorize("identity.read", loaded.resource);
  await piiDb();
  const id = await SubjectIdentity().findById(loaded.caseDoc.subjectId).lean();
  await record({ actorType: "USER", actorId: user.id, action: "identity.view", entityType: "case", entityId: String(loaded.caseDoc._id) });
  const extras = await staffContactExtras(loaded.caseDoc._id, loaded.caseDoc.subjectId);
  return {
    fullName: open(id?.fullNameEnc),
    phone: open(id?.phoneEnc),
    address: open(id?.addressEnc),
    email: open(id?.emailEnc),
    ...extras,
    canChangePhone: extras.hasAccount && !!access(user, "case.oversee"),
  };
});
