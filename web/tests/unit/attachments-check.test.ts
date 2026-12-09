/**
 * C.6 (9 Dec 2026): documents a complainant adds are checked by their content, not their name; limits are 3 files of
 * 2 MB, photos and PDF only. Pure checks from `core/attachments/check.ts`.
 */
import { describe, expect, it } from "vitest";
import { checkAttachment, cleanName, formatOf, MAX_FILE_BYTES, MAX_FILES, sniff } from "@/core/attachments/check";

const bytes = (...head: number[]) => new Uint8Array([...head, ...new Array(16).fill(0)]);
const PNG = bytes(0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a);
const JPG = bytes(0xff, 0xd8, 0xff, 0xe0);
const PDF = bytes(0x25, 0x50, 0x44, 0x46, 0x2d, 0x31, 0x2e, 0x37);
const WEBP = bytes(0x52, 0x49, 0x46, 0x46, 0x10, 0, 0, 0, 0x57, 0x45, 0x42, 0x50);
const EXE = bytes(0x4d, 0x5a, 0x90, 0x00); // "MZ", a Windows program
const HTML = new TextEncoder().encode("<html><script>alert(1)</script></html>");

describe("attachment content check (C.6)", () => {
  it("recognises photos and PDF by their first bytes", () => {
    expect(sniff(PNG)).toBe("image/png");
    expect(sniff(JPG)).toBe("image/jpeg");
    expect(sniff(PDF)).toBe("application/pdf");
    expect(sniff(WEBP)).toBe("image/webp");
    expect(sniff(EXE)).toBeNull();
    expect(sniff(HTML)).toBeNull();
    expect(sniff(new Uint8Array([0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x41, 0x56, 0x45]))).toBeNull(); // RIFF WAVE, not WebP
  });

  it("accepts a file only when name, reported type and content agree", () => {
    expect(checkAttachment({ name: "gate.png", type: "image/png", bytes: PNG }, 0)).toEqual({ ok: true, mime: "image/png", name: "gate.png" });
    expect(checkAttachment({ name: "FIR.PDF", type: "application/pdf", bytes: PDF }, 0)).toMatchObject({ ok: true, mime: "application/pdf" });
    expect(checkAttachment({ name: "photo.jpeg", type: "", bytes: JPG }, 0)).toMatchObject({ ok: true, mime: "image/jpeg" }); // no reported type
    expect(checkAttachment({ name: "run.png", type: "image/png", bytes: EXE }, 0)).toEqual({ ok: false, reason: "type" }); // renamed program
    expect(checkAttachment({ name: "page.pdf", type: "application/pdf", bytes: HTML }, 0)).toEqual({ ok: false, reason: "type" });
    expect(checkAttachment({ name: "gate.pdf", type: "application/pdf", bytes: PNG }, 0)).toEqual({ ok: false, reason: "type" }); // name says PDF, content is PNG
    expect(checkAttachment({ name: "gate.png", type: "image/jpeg", bytes: PNG }, 0)).toEqual({ ok: false, reason: "type" }); // reported type disagrees
    expect(checkAttachment({ name: "gate", type: "image/png", bytes: PNG }, 0)).toEqual({ ok: false, reason: "type" }); // no extension
  });

  it("refuses empty, oversized and extra files", () => {
    expect(checkAttachment({ name: "a.png", type: "image/png", bytes: new Uint8Array() }, 0)).toEqual({ ok: false, reason: "empty" });
    const big = new Uint8Array(MAX_FILE_BYTES + 1);
    big.set(PNG);
    expect(checkAttachment({ name: "a.png", type: "image/png", bytes: big }, 0)).toEqual({ ok: false, reason: "size" });
    expect(checkAttachment({ name: "a.png", type: "image/png", bytes: PNG }, MAX_FILES)).toEqual({ ok: false, reason: "count" });
    expect(checkAttachment({ name: "a.png", type: "image/png", bytes: PNG }, MAX_FILES - 1).ok).toBe(true);
  });

  it("cleans file names: no folders, control or path characters, kept short with the extension", () => {
    expect(cleanName("C:\\Users\\me\\Desktop\\gate.png")).toBe("gate.png");
    expect(cleanName("../../etc/x.pdf")).toBe("x.pdf");
    expect(cleanName('re"port<1>\u0000.pdf')).toBe("report1.pdf");
    const long = cleanName(`${"a".repeat(300)}.pdf`);
    expect(long).toHaveLength(120);
    expect(long.endsWith(".pdf")).toBe(true);
  });

  it("labels formats", () => {
    expect([formatOf("application/pdf"), formatOf("image/jpeg"), formatOf("image/png"), formatOf("image/webp")]).toEqual(["PDF", "JPG", "PNG", "WEBP"]);
  });
});
