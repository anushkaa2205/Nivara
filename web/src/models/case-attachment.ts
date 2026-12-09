/**
 * `case_attachments` collection (Phase C, task C.6, 9 Dec 2026): photos and PDFs the complainant added to their
 * complaint. The content and the file name are encrypted (rule 9); only the type, size and a content hash are plain.
 * Never analysed by the AI. Read by the person who added them and by staff allowed to read the complaint
 * (`case.transcript.read`); police and welfare never (rule 8).
 */
import { Schema } from "mongoose";
import { ATTACHMENT_MIMES } from "@/core/attachments/check";
import { getModel, ObjectId, appendOnly } from "./_shared";

const CaseAttachmentSchema = new Schema(
  {
    caseId: { type: ObjectId, ref: "Case", required: true },
    interactionId: { type: ObjectId, ref: "Interaction", required: true },
    /** Who added it; the complainant only, for now */
    addedBy: { type: String, enum: ["COMPLAINANT"], required: true },
    fileNameEnc: { type: String, required: true },
    mime: { type: String, enum: ATTACHMENT_MIMES, required: true },
    bytes: { type: Number, required: true },
    /** SHA-256 of the content: the same file sent twice (a retried submit) is stored once */
    sha256: { type: String, required: true },
    /** The file itself, base64 then encrypted */
    dataEnc: { type: String, required: true },
  },
  appendOnly,
);
CaseAttachmentSchema.index({ caseId: 1, createdAt: 1 });
CaseAttachmentSchema.index({ caseId: 1, sha256: 1 }, { unique: true });

export const CaseAttachment = getModel("CaseAttachment", CaseAttachmentSchema, "case_attachments");
