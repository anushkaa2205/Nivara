/**
 * Help assistant answers (9 Dec 2026). Anushka's exception to rule 2: the assistant may show answers written by the
 * model about using Nivara, grounded in the written answers, with these steps in this order:
 *
 *  1. Danger first: the safety lexicon (in-process, rule 4) and the assistant's danger words. A match returns the
 *     written danger topic (112 / 14566) and the model is never called.
 *  2. The question is redacted before it leaves the server (rule 9). Only this question is sent, never the history;
 *     the assistant has no access to the person's account or cases.
 *  3. The model answers from the written topics only (analysis service /v1/assist).
 *  4. core/assistant/guardrails.ts checks the answer. Out of scope, a failed check, or the service being down or slow
 *     gives the written topic that matches the question, or the written fallback.
 * Nothing is stored and the question is never logged.
 */
import { randomUUID } from "node:crypto";
import { assist, type Analysis } from "@/core/analysis-client/client";
import type { AssistResponse } from "@/core/analysis-client/schema";
import { redact } from "@/core/privacy/redact";
import { scan } from "@/core/safety-lexicon/engine";
import type { OverrideFlag } from "@/core/scoring/types";
import type { AssistantAnswer } from "@/contracts/assistant";
import { DANGER_TOPIC, matchTopic, type HelpTopic } from "@/lib/help-assistant";
import { checkAssistantAnswer } from "./guardrails";

/** Lexicon flags that mean the person may be in danger now: the written 112 / 14566 answer, never the model's. */
const DANGER_FLAGS: readonly OverrideFlag[] = [
  "SUICIDAL_INTENT",
  "PASSIVE_SUICIDAL_IDEATION",
  "ACCUSED_PRESENT",
  "CONFINED",
  "SERIOUS_INJURY",
  "THREAT_TO_LIFE",
  "NOT_SAFE_NOW",
];

export interface AssistantDeps {
  assist: (req: Parameters<typeof assist>[0]) => Promise<Analysis<AssistResponse>>;
  scan: typeof scan;
  newId: () => string;
}

export const defaultAssistantDeps = (): AssistantDeps => ({ assist: (req) => assist(req), scan, newId: randomUUID });

export function isDanger(question: string, topics: readonly HelpTopic[], dangerWords: readonly string[], lexicon: typeof scan = scan): boolean {
  if (lexicon(question).some((m) => !m.negated && m.flags.some((f) => DANGER_FLAGS.includes(f)))) return true;
  return matchTopic(question, topics, dangerWords) === DANGER_TOPIC;
}

export async function answerQuestion(
  input: { question: string; language: string },
  data: { topics: readonly HelpTopic[]; dangerWords: readonly string[] },
  deps: AssistantDeps = defaultAssistantDeps(),
): Promise<AssistantAnswer> {
  const { question, language } = input;
  if (isDanger(question, data.topics, data.dangerWords, deps.scan)) return { kind: "danger", topicId: DANGER_TOPIC };

  const written = (): AssistantAnswer => ({ kind: "written", topicId: matchTopic(question, data.topics, data.dangerWords) });
  const knowledge = data.topics.map((t) => ({ id: t.id, question: t.question, answer: t.answer }));
  const res = await deps.assist({ requestId: deps.newId(), question: redact(question).text, language, knowledge });
  if (res.degraded) return written();
  const checked = checkAssistantAnswer(res.result, knowledge);
  if (!checked.ok) return written();
  return { kind: "ai", answer: checked.answer, topicIds: checked.topicIds };
}
