/**
 * The home page help assistant's matching (9 Dec 2026). Browser-safe and pure.
 *
 * Rule 2 (CLAUDE.md): the AI never talks to the person. The assistant only shows answers written in advance and
 * translated in messages/*.json; this picks which one from the words typed. Nothing typed leaves the browser.
 * Words that suggest danger always win, so the 112 / 14566 answer comes first.
 */

export interface HelpAction {
  label: string;
  href: string;
  tone: "primary" | "secondary" | "danger";
}

export interface HelpTopic {
  id: string;
  question: string;
  answer: string;
  /** Words or short phrases, already lower-case; a match is at the start of a word ("track" finds "tracking") */
  keywords: string[];
  actions: HelpAction[];
  urgent?: boolean;
}

/** The id of the danger topic; `dangerWords` lead to it before anything else. */
export const DANGER_TOPIC = "danger";

/** Lower-case, letters, marks (Indian scripts) and digits only, single spaces, padded so words can be found by their start. */
export function normalise(text: string): string {
  const words = text
    .normalize("NFC")
    .toLowerCase()
    .replace(/[^\p{L}\p{M}\p{N}]+/gu, " ")
    .trim();
  return ` ${words} `;
}

/** Marks a weak keyword in messages ("~complaint"): it counts half, so a more specific word wins a tie. */
const WEAK = "~";

/** "a, ~b ,c" → ["a", "~b", "c"] (lower-case, no empties, no repeats; a leading ~ is kept). */
export function splitWords(list: string): string[] {
  return [
    ...new Set(
      list
        .split(",")
        .map((raw) => {
          const word = normalise(raw).trim();
          return word && raw.trim().startsWith(WEAK) ? WEAK + word : word;
        })
        .filter(Boolean),
    ),
  ];
}

/**
 * The score of the keywords found in the query: 1 each, a weak one ½. A keyword that is only the start of another
 * found keyword ("complain", "complaint") counts once.
 */
function hits(padded: string, keywords: readonly string[]): number {
  const found = keywords
    .map((k) => (k.startsWith(WEAK) ? { word: k.slice(WEAK.length), weight: 0.5 } : { word: k, weight: 1 }))
    .filter((k) => padded.includes(` ${k.word}`));
  return found.filter((k) => !found.some((o) => o.word !== k.word && o.word.startsWith(k.word))).reduce((sum, k) => sum + k.weight, 0);
}

/** The topic that best answers `query`, or null when nothing matches (the assistant then points to 14566). */
export function matchTopic(query: string, topics: readonly HelpTopic[], dangerWords: readonly string[]): string | null {
  const q = normalise(query);
  if (!q.trim()) return null;
  if (hits(q, dangerWords) > 0 && topics.some((t) => t.id === DANGER_TOPIC)) return DANGER_TOPIC;
  let best: { id: string; score: number } | null = null;
  for (const t of topics) {
    const score = hits(q, t.keywords);
    if (score > 0 && (!best || score > best.score)) best = { id: t.id, score };
  }
  return best?.id ?? null;
}
