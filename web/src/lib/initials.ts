/** A person's initials for an avatar (9 Dec 2026): first and last name, any script. Browser-safe and server-safe. */
export function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  const letters = (parts.length > 1 ? [parts[0]!, parts[parts.length - 1]!] : parts.slice(0, 1)).map((p) => Array.from(p)[0] ?? "");
  return letters.join("").toUpperCase() || "?";
}
