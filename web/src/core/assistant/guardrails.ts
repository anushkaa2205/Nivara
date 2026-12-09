/**
 * Checks on a help assistant answer written by the model (9 Dec 2026), before the person sees it. Pure.
 *
 * The assistant is the one place an AI writes text the person sees (Anushka's exception to rule 2), so the answer
 * must stay inside the written answers it was given:
 *  - plain text only: HTML, markdown and links are removed;
 *  - no number that is not in the written answers (no invented phone numbers, dates or amounts);
 *  - no e-mail address; no score, band or diagnostic words (rule 1);
 *  - at most 600 characters, cut at a sentence end;
 *  - only topic ids that exist (the buttons under the answer come from those topics, never from the model).
 * Anything that fails is replaced by a written answer.
 */

export interface KnowledgeTopic {
  id: string;
  question: string;
  answer: string;
}

export type GuardResult = { ok: true; answer: string; topicIds: string[] } | { ok: false; reason: string };

export const MAX_ANSWER_CHARS = 600;
const MAX_TOPICS = 2;

/** Devanagari, Bengali and Tamil digits as ASCII, so "१४५६६" and "14566" are the same number. */
const INDIC_ZERO = [0x0966, 0x09e6, 0x0be6];
function asciiDigits(text: string): string {
  return text.replace(/[०-९০-৯௦-௯]/g, (ch) => {
    const code = ch.charCodeAt(0);
    const zero = INDIC_ZERO.find((z) => code >= z && code <= z + 9) ?? code;
    return String(code - zero);
  });
}

const numbersIn = (text: string) => new Set(asciiDigits(text).match(/\d+/g) ?? []);

/** Rule 1: never a score, band, indicator or diagnosis in front of the person. */
const FORBIDDEN = /\b(svi|scores?|scoring|risk (band|level)|vulnerability index|indicators?|diagnos\w*|ptsd|depression|disorder)\b/i;

export function plainText(text: string): string {
  return text
    .replace(/<[^>]*>/g, " ") // HTML
    .replace(/\[([^\]]*)\]\([^)]*\)/g, "$1") // [label](link) → label
    .replace(/\b(?:https?:\/\/|www\.)\S+/gi, " ") // bare links
    .replace(/[*_`#>]+/g, " ") // markdown marks
    .replace(/^\s*[-•]\s+/gm, "") // list bullets
    .replace(/\s+/g, " ")
    .trim();
}

/** Cuts to `max` characters, at the last sentence end that fits when there is one. */
export function capLength(text: string, max = MAX_ANSWER_CHARS): string {
  if (text.length <= max) return text;
  const head = text.slice(0, max);
  const end = Math.max(...[".", "?", "!", "।"].map((p) => head.lastIndexOf(p)));
  return end > max / 3 ? head.slice(0, end + 1) : `${head.trimEnd()}…`;
}

export function checkAssistantAnswer(res: { inScope: boolean; answer: string; topicIds: string[] }, knowledge: readonly KnowledgeTopic[]): GuardResult {
  if (!res.inScope) return { ok: false, reason: "out-of-scope" };
  const answer = capLength(plainText(res.answer));
  if (!answer) return { ok: false, reason: "empty" };
  if (/\S+@\S+\.\S+/.test(answer)) return { ok: false, reason: "email" };
  if (FORBIDDEN.test(answer)) return { ok: false, reason: "forbidden-words" };
  const allowed = numbersIn(knowledge.map((k) => `${k.question} ${k.answer}`).join(" "));
  for (const n of numbersIn(answer)) if (!allowed.has(n)) return { ok: false, reason: "unknown-number" };
  const known = new Set(knowledge.map((k) => k.id));
  const topicIds = [...new Set(res.topicIds)].filter((id) => known.has(id)).slice(0, MAX_TOPICS);
  return { ok: true, answer, topicIds };
}
