/**
 * Documents on a case (Phase C, task C.6, 9 Dec 2026). The integration API adds them while the interaction is
 * active (the portal sends them just before the complaint is registered); the person's case page and the staff
 * complaint panel read them. Stored encrypted (rule 9), never sent to the AI, audited by codes only: the audit
 * trail holds the id, type and size, never the name or content.
 */
import { createHash } from "node:crypto";
import { Types } from "mongoose";
import { record } from "@/core/audit/record";
import { decrypt, encrypt } from "@/core/privacy/crypto";
import { db } from "@/lib/db";
import { ApiError } from "@/lib/problem";
import { CaseAttachment } from "@/models";
import { checkAttachment, formatOf, type AttachmentMime } from "./check";

export interface AttachmentInfo {
  id: string;
  name: string;
  mime: AttachmentMime;
  format: string;
  bytes: number;
  addedAt: string;
}

const REJECT: Record<"empty" | "size" | "type" | "count", { code: "VALIDATION_FAILED" | "PAYLOAD_TOO_LARGE"; detail: string }> = {
  empty: { code: "VALIDATION_FAILED", detail: "The file is empty" },
  size: { code: "PAYLOAD_TOO_LARGE", detail: "A file may be at most 2 MB" },
  type: { code: "VALIDATION_FAILED", detail: "Only photos (JPG, PNG, WebP) and PDF files are accepted, and the content must match the name" },
  count: { code: "VALIDATION_FAILED", detail: "A complaint may have at most 3 documents" },
};

const oid = (v: unknown) => new Types.ObjectId(String(v));

/** Adds one file to the case. The same content sent again (a retried submit) returns the stored one. */
export async function addAttachment(
  target: { caseId: string; interactionId: string },
  file: { name: string; type: string; bytes: Uint8Array },
  actor: { type: "API_CLIENT"; id: string },
): Promise<{ attachmentId: string; mime: AttachmentMime; bytes: number; duplicate: boolean }> {
  await db();
  const sha256 = createHash("sha256").update(file.bytes).digest("hex");
  const same = await CaseAttachment.findOne({ caseId: oid(target.caseId), sha256 }).select("mime bytes").lean();
  if (same) return { attachmentId: String(same._id), mime: same.mime as AttachmentMime, bytes: same.bytes, duplicate: true };

  const checked = checkAttachment(file, await CaseAttachment.countDocuments({ caseId: oid(target.caseId) }));
  if (!checked.ok) throw new ApiError(REJECT[checked.reason].code, REJECT[checked.reason].detail);

  const doc = await CaseAttachment.create({
    caseId: oid(target.caseId),
    interactionId: oid(target.interactionId),
    addedBy: "COMPLAINANT",
    fileNameEnc: encrypt(checked.name),
    mime: checked.mime,
    bytes: file.bytes.length,
    sha256,
    dataEnc: encrypt(Buffer.from(file.bytes).toString("base64")),
  });
  await record({
    actorType: actor.type,
    actorId: actor.id,
    action: "attachment.add",
    entityType: "case",
    entityId: target.caseId,
    metadata: { attachmentId: String(doc._id), mime: checked.mime, bytes: file.bytes.length },
  });
  return { attachmentId: String(doc._id), mime: checked.mime, bytes: file.bytes.length, duplicate: false };
}

/** The documents on a case, oldest first, with their names (for the person and permitted staff only). */
export async function listAttachments(caseId: unknown): Promise<AttachmentInfo[]> {
  await db();
  const rows = await CaseAttachment.find({ caseId: oid(caseId) }).sort({ createdAt: 1 }).select("fileNameEnc mime bytes createdAt").lean();
  return rows.map((r) => ({
    id: String(r._id),
    name: decrypt(r.fileNameEnc),
    mime: r.mime as AttachmentMime,
    format: formatOf(r.mime as AttachmentMime),
    bytes: r.bytes,
    addedAt: (r.createdAt as Date).toISOString(),
  }));
}

/** One document's content, only if it belongs to the case. */
export async function readAttachment(caseId: unknown, attachmentId: string): Promise<{ name: string; mime: AttachmentMime; data: Buffer }> {
  if (!/^[a-f0-9]{24}$/.test(attachmentId)) throw new ApiError("NOT_FOUND");
  await db();
  const r = await CaseAttachment.findOne({ _id: oid(attachmentId), caseId: oid(caseId) }).select("fileNameEnc mime dataEnc").lean();
  if (!r) throw new ApiError("NOT_FOUND");
  return { name: decrypt(r.fileNameEnc), mime: r.mime as AttachmentMime, data: Buffer.from(decrypt(r.dataEnc), "base64") };
}

/**
 * The file as a download. Always `attachment` (never shown inline from our origin), with the checked type, no
 * sniffing and a sandbox, so a crafted file can never run as a page of the site.
 */
export function fileResponse(file: { name: string; mime: string; data: Buffer }): Response {
  const ascii = file.name.replace(/[^\x20-\x7e]/g, "_").replace(/["\\]/g, "_");
  return new Response(new Uint8Array(file.data), {
    headers: {
      "content-type": file.mime,
      "content-length": String(file.data.length),
      "content-disposition": `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.name)}`,
      "x-content-type-options": "nosniff",
      "content-security-policy": "sandbox; default-src 'none'",
      "cache-control": "private, no-store",
    },
  });
}

/** The multipart body's `file` part, refused early when the request is plainly too big. */
export async function fileFromForm(req: Request): Promise<{ name: string; type: string; bytes: Uint8Array }> {
  if (Number(req.headers.get("content-length") ?? "0") > 2 * 1024 * 1024 + 64 * 1024) throw new ApiError("PAYLOAD_TOO_LARGE", REJECT.size.detail);
  const form = await req.formData().catch(() => null);
  const f = form?.get("file");
  if (!(f instanceof Blob)) throw new ApiError("VALIDATION_FAILED", "file is required");
  return { name: f instanceof File ? f.name : String(form?.get("name") ?? ""), type: f.type, bytes: new Uint8Array(await f.arrayBuffer()) };
}
