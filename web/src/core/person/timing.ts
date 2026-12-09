/** Complainant session timing (9 Dec 2026). Browser-safe: the idle timer on the page and the server use the same numbers. */

/** Signed out after this long without activity (typing, speaking, scrolling, tapping). */
export const IDLE_MS = 15 * 60_000;
/** The page warns this long before the idle limit. */
export const WARN_BEFORE_MS = 60_000;
/** The page tells the server about activity at most this often. */
export const PING_EVERY_MS = 60_000;
/** Pages dispatch this event for activity the browser does not see as input (spoken words arriving). */
export const ACTIVITY_EVENT = "nivara:activity";
