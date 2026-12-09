/**
 * The help assistant's order of checks (9 Dec 2026): danger never reaches the model, the question is redacted before
 * it leaves, and anything the model cannot answer safely becomes a written answer.
 */
import { describe, expect, it, vi } from "vitest";
import { answerQuestion, isDanger, type AssistantDeps } from "@/core/assistant/service";
import type { AssistResponse } from "@/core/analysis-client/schema";
import { DANGER_TOPIC, type HelpTopic } from "@/lib/help-assistant";

vi.mock("@/core/analysis-client/client", () => ({ assist: vi.fn() }));

const topics: HelpTopic[] = [
  { id: "free", question: "Is it free?", answer: "Yes. It costs nothing; the helpline 14566 is free too.", keywords: ["free", "cost", "pay"], actions: [] },
  { id: "track", question: "How do I follow my complaint?", answer: "Sign in and open My cases.", keywords: ["track", "status"], actions: [] },
  { id: DANGER_TOPIC, question: "What if I am in danger?", answer: "Call 112 now.", keywords: [], actions: [], urgent: true },
];
const dangerWords = ["threat", "unsafe"];
const data = { topics, dangerWords };

function deps(result: AssistResponse | null): AssistantDeps & { calls: { question: string }[] } {
  const calls: { question: string }[] = [];
  return {
    calls,
    newId: () => "req-1",
    scan: () => [],
    assist: async (req) => {
      calls.push(req);
      return result ? { degraded: false, result } : { degraded: true, reason: "timeout" };
    },
  };
}
const ai = (answer: string, topicIds = ["free"], inScope = true): AssistResponse => ({ inScope, answer, topicIds, modelVersion: "test" });

describe("answerQuestion", () => {
  it("answers danger with the written topic and never calls the model", async () => {
    const d = deps(ai("anything"));
    expect(await answerQuestion({ question: "he made a threat against me", language: "en" }, data, d)).toEqual({ kind: "danger", topicId: DANGER_TOPIC });
    expect(d.calls).toHaveLength(0);
  });

  it("treats a safety-lexicon match as danger too (rule 4), but not a negated one", () => {
    const hit = [{ negated: false, flags: ["NOT_SAFE_NOW"] }] as unknown as ReturnType<AssistantDeps["scan"]>;
    const negated = [{ negated: true, flags: ["NOT_SAFE_NOW"] }] as unknown as ReturnType<AssistantDeps["scan"]>;
    expect(isDanger("words", topics, dangerWords, () => hit)).toBe(true);
    expect(isDanger("words", topics, dangerWords, () => negated)).toBe(false);
  });

  it("redacts the question before it leaves (rule 9)", async () => {
    const d = deps(ai("Yes, it is free."));
    await answerQuestion({ question: "is it free? call me on 9876543210", language: "en" }, data, d);
    expect(d.calls[0]!.question).not.toContain("9876543210");
  });

  it("returns a checked AI answer with known topics", async () => {
    const d = deps(ai("Yes, it is free, and so is the helpline 14566.", ["free", "nope"]));
    expect(await answerQuestion({ question: "do I pay anything", language: "en" }, data, d)).toEqual({
      kind: "ai",
      answer: "Yes, it is free, and so is the helpline 14566.",
      topicIds: ["free"],
    });
  });

  it("falls back to the written answer when the model is down, out of scope, or fails a check", async () => {
    const q = { question: "what is my status", language: "en" };
    expect(await answerQuestion(q, data, deps(null))).toEqual({ kind: "written", topicId: "track" });
    expect(await answerQuestion(q, data, deps(ai("", [], false)))).toEqual({ kind: "written", topicId: "track" });
    expect(await answerQuestion(q, data, deps(ai("Call 1800 000 111.")))).toEqual({ kind: "written", topicId: "track" });
    expect(await answerQuestion({ question: "what is the weather", language: "en" }, data, deps(null))).toEqual({ kind: "written", topicId: null });
  });
});
