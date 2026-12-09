/**
 * Which hand-made stage changes are allowed (case-centric work, Phase C, 9 Dec 2026). Pure: no database, no clock.
 *
 * The five stages and the automatic, forward-only rules stay as they are (`lifecycle.ts`, docs/hasini_portals.md §3).
 * This adds the two rules a lasting case record needs:
 *  - A closed case only leaves Closed by being reopened, with a written reason (its own action and audit entry).
 *    The plain stage change cannot take it out of Closed, so no case is reopened silently.
 *  - Reopening puts the case back at "Being reviewed": someone has to look at it again before anything else.
 */
import type { CaseStatus } from "@/models/enums";

/** Where a reopened case goes. */
export const REOPEN_TO: CaseStatus = "UNDER_REVIEW";

export type StageChangeCheck = { ok: true } | { ok: false; code: "INVALID_TRANSITION"; detail: string };

/** A staff member setting the stage by hand (PATCH /cases/{id}). */
export function checkStageChange(from: CaseStatus, to: CaseStatus): StageChangeCheck {
  if (from === "CLOSED" && to !== "CLOSED") return { ok: false, code: "INVALID_TRANSITION", detail: "A closed case is reopened with a reason, not by changing its stage" };
  return { ok: true };
}

/** Reopening (POST /cases/{id}/reopen): only a closed case. */
export function checkReopen(current: CaseStatus): StageChangeCheck {
  if (current !== "CLOSED") return { ok: false, code: "INVALID_TRANSITION", detail: "Only a closed case can be reopened" };
  return { ok: true };
}
