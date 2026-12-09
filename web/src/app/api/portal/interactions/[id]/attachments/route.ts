/**
 * POST /api/portal/interactions/{id}/attachments (Phase C, task C.6): one of the files the person picked on "What
 * happened", sent on Submit just before the complaint is registered, relayed to
 * `POST /api/v1/integration/…/attachments` with the portal key. Public: only this browser's own cases, signed in.
 * The reply is a receipt only.
 */
import { fileFromForm } from "@/core/attachments/service";
import { requirePerson } from "@/core/person/http";
import { passThrough } from "@/core/portal/assistant";
import { callModule } from "@/core/portal/client";
import { publicPortalRoute } from "@/core/portal/public";
import { originOf } from "@/core/portal/route";
import { ApiError } from "@/lib/problem";

export const POST = publicPortalRoute({ limit: "other", owned: true }, async ({ req, params }) => {
  const id = String(params.id);
  await requirePerson(req);
  const file = await fileFromForm(req);
  const form = new FormData();
  form.set("file", new Blob([new Uint8Array(file.bytes)], { type: file.type }), file.name);
  const r = await callModule<{ attachmentId?: string; code?: string; detail?: string }>(originOf(req), `/interactions/${id}/attachments`, { form });
  if (r.status === 400 || r.status === 413) throw new ApiError(r.status === 413 ? "PAYLOAD_TOO_LARGE" : "VALIDATION_FAILED", r.body?.detail ?? "That file could not be accepted");
  if (r.status !== 201 && r.status !== 200) passThrough(r.status, r.body?.code);
  return { ok: true as const };
});
