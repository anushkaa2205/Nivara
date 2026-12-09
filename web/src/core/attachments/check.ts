/**
 * Documents a complainant adds to their complaint (Phase C, task C.6, 9 Dec 2026). Pure: no database, no clock.
 *
 * A file is accepted only when its name, the type the browser reported and its actual content all agree, and the
 * content is checked by its opening bytes, never trusted from the name: a renamed program is not a photo. Photos
 * (JPG, PNG, WebP) and PDF only, at most MAX_FILES of MAX_FILE_BYTES each (the limits the portal shows). The file
 * name is kept for the person and staff, cleaned of paths and control characters; it is stored encrypted, because a
 * name can carry personal details (rule 9).
 */

export const ATTACHMENT_MIMES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export type AttachmentMime = (typeof ATTACHMENT_MIMES)[number];

export const MAX_FILES = 3;
export const MAX_FILE_BYTES = 2 * 1024 * 1024;
const MAX_NAME = 120;

const BY_EXTENSION: Record<string, AttachmentMime> = { jpg: "image/jpeg", jpeg: "image/jpeg", png: "image/png", webp: "image/webp", pdf: "application/pdf" };

/** Short format label shown beside a file: "PDF", "JPG", "PNG", "WEBP". */
export function formatOf(mime: AttachmentMime): string {
  return mime === "application/pdf" ? "PDF" : mime === "image/jpeg" ? "JPG" : mime === "image/png" ? "PNG" : "WEBP";
}

const startsWith = (b: Uint8Array, sig: readonly number[], at = 0) => b.length >= at + sig.length && sig.every((v, i) => b[at + i] === v);

/** What the content really is, from its first bytes, or null when it is none of the accepted kinds. */
export function sniff(b: Uint8Array): AttachmentMime | null {
  if (startsWith(b, [0xff, 0xd8, 0xff])) return "image/jpeg";
  if (startsWith(b, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) return "image/png";
  if (startsWith(b, [0x52, 0x49, 0x46, 0x46]) && startsWith(b, [0x57, 0x45, 0x42, 0x50], 8)) return "image/webp"; // RIFF....WEBP
  if (startsWith(b, [0x25, 0x50, 0x44, 0x46, 0x2d])) return "application/pdf"; // %PDF-
  return null;
}

/** The name without any folder part, control or path characters, trimmed to MAX_NAME (the extension kept). */
export function cleanName(raw: string): string {
  const base = (raw.split(/[\\/]/).pop() ?? "")
    .replace(/[\u0000-\u001f\u007f"<>|:*?]/g, "")
    .replace(/\s+/g, " ")
    .trim();
  if (base.length <= MAX_NAME) return base;
  const dot = base.lastIndexOf(".");
  const ext = dot > 0 && base.length - dot <= 6 ? base.slice(dot) : "";
  return base.slice(0, MAX_NAME - ext.length) + ext;
}

export type AttachmentCheck = { ok: true; mime: AttachmentMime; name: string } | { ok: false; reason: "empty" | "size" | "type" | "count" };

/**
 * One file against the rules. `already` is how many documents the case holds. The extension, the reported type
 * (when the browser gave one) and the content must all name the same kind.
 */
export function checkAttachment(file: { name: string; type: string; bytes: Uint8Array }, already: number): AttachmentCheck {
  if (already >= MAX_FILES) return { ok: false, reason: "count" };
  if (file.bytes.length === 0) return { ok: false, reason: "empty" };
  if (file.bytes.length > MAX_FILE_BYTES) return { ok: false, reason: "size" };
  const name = cleanName(file.name);
  const ext = name.includes(".") ? (name.toLowerCase().split(".").pop() ?? "") : "";
  const byName = BY_EXTENSION[ext];
  const real = sniff(file.bytes);
  const reported = file.type.toLowerCase();
  if (!byName || !real || byName !== real || (reported && reported !== "application/octet-stream" && reported !== real)) return { ok: false, reason: "type" };
  return { ok: true, mime: real, name };
}
