/** Checks on AI-written help assistant answers before the person sees them (9 Dec 2026). */
import { describe, expect, it } from "vitest";
import { capLength, checkAssistantAnswer, plainText, type KnowledgeTopic } from "@/core/assistant/guardrails";

const K: KnowledgeTopic[] = [
  { id: "free", question: "Is it free?", answer: "Yes. Registering costs nothing, and so does calling the helpline 14566." },
  { id: "danger", question: "What if I am in danger right now?", answer: "Call 112 now." },
];
const ok = (answer: string, topicIds: string[] = ["free"]) => checkAssistantAnswer({ inScope: true, answer, topicIds }, K);

describe("checkAssistantAnswer", () => {
  it("passes a plain answer that keeps to the written numbers, with known topics only", () => {
    expect(ok("Yes, it is free. You can also call 14566, or 112 in an emergency.", ["free", "made-up", "free"])).toEqual({
      ok: true,
      answer: "Yes, it is free. You can also call 14566, or 112 in an emergency.",
      topicIds: ["free"],
    });
  });

  it("refuses an invented number, in any script", () => {
    expect(ok("Call 1800 123 456 for help.")).toEqual({ ok: false, reason: "unknown-number" });
    expect(ok("Call ९८७६५ for help.")).toEqual({ ok: false, reason: "unknown-number" });
    expect(ok("१४५६६ पर कॉल करें।").ok).toBe(true); // 14566 in Devanagari digits is in the written answers
  });

  it("refuses scores, bands, diagnoses and e-mail addresses (rule 1)", () => {
    for (const a of ["Your risk band is low.", "Your score is fine.", "This sounds like PTSD.", "Write to help@example.org."]) expect(ok(a).ok).toBe(false);
  });

  it("refuses out-of-scope and empty answers", () => {
    expect(checkAssistantAnswer({ inScope: false, answer: "Sunny.", topicIds: [] }, K)).toEqual({ ok: false, reason: "out-of-scope" });
    expect(ok("  **  ")).toEqual({ ok: false, reason: "empty" });
  });

  it("removes links, HTML and markdown", () => {
    expect(plainText("**Yes**, see [this page](https://x.example) or www.x.example <b>now</b>\n- free")).toBe("Yes , see this page or now free");
    const r = ok("Yes. Visit https://evil.example to pay nothing.");
    expect(r.ok && r.answer).toBe("Yes. Visit to pay nothing.");
  });

  it("caps the length at a sentence end", () => {
    const long = `${"It is free. ".repeat(80)}`;
    const capped = capLength(long);
    expect(capped.length).toBeLessThanOrEqual(600);
    expect(capped.endsWith(".")).toBe(true);
    expect(capLength("a".repeat(700))).toHaveLength(601); // no sentence end: cut with an ellipsis
  });
});
