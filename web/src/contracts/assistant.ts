/** The help assistant's API (9 Dec 2026): `POST /api/assistant`. Public; nothing is stored. */
import { z } from "zod";
import { VictimLang } from "./interaction";

export const ASSISTANT_MAX_QUESTION = 300;

export const AssistantQuestion = z.object({
  question: z.string().trim().min(1).max(ASSISTANT_MAX_QUESTION),
  language: VictimLang,
});
export type AssistantQuestion = z.infer<typeof AssistantQuestion>;

/**
 * - `ai`: an answer written by the model, checked by core/assistant/guardrails.ts; buttons come from `topicIds`.
 * - `written`: a written topic (or, with no topic, the written fallback).
 * - `danger`: the written danger topic; the model was never called.
 */
export const AssistantAnswer = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("ai"), answer: z.string(), topicIds: z.array(z.string()) }),
  z.object({ kind: z.literal("written"), topicId: z.string().nullable() }),
  z.object({ kind: z.literal("danger"), topicId: z.string() }),
]);
export type AssistantAnswer = z.infer<typeof AssistantAnswer>;
