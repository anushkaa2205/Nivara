/**
 * A plain error for "the database could not be reached" (9 Dec 2026).
 *
 * The driver's connection error carries a `cause` holding class instances (the cluster description). When a page
 * throws it, React tries to send that `cause` to the browser and fails with "Only plain objects ... can be passed to
 * Client Components", hiding the real problem behind a second error. This error keeps only the name of the original
 * error (never the connection string) and has no `cause`, so the page's error screen can show.
 */
export class DatabaseUnavailable extends Error {
  readonly code = "DATABASE_UNAVAILABLE";
  constructor(which: "assessment" | "pii", original: unknown) {
    const kind = original instanceof Error ? original.name : "Error";
    super(`The ${which} database could not be reached (${kind}). Check the network and the Atlas IP access list.`);
    this.name = "DatabaseUnavailable";
  }
}
