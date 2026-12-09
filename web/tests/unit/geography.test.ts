/** The seeded states and districts (scripts/geography.ts, 9 Dec 2026) and the picker's grouping. */
import { describe, expect, it } from "vitest";
import { groupByState, matchesDistrict } from "@/components/person/district-picker";
import { DEFAULT_DISTRICT } from "@/lib/portal-defaults";
import { STATES } from "../../scripts/geography";

const all = STATES.flatMap((s) => s.districts.map(([code, name]) => ({ code, name, state: s.name, stateCode: s.code })));

describe("geography seed", () => {
  it("has unique state codes, state names and district codes", () => {
    expect(new Set(STATES.map((s) => s.code)).size).toBe(STATES.length);
    expect(new Set(STATES.map((s) => s.name)).size).toBe(STATES.length);
    expect(new Set(all.map((d) => d.code)).size).toBe(all.length);
  });

  it("gives every district a <state>-<3 letters> code under its own state", () => {
    for (const d of all) expect(d.code).toMatch(new RegExp(`^${d.stateCode}-[A-Z0-9]{3}$`));
  });

  it("keeps the six districts used before 9 Dec 2026 (cases and accounts point at them) and the default", () => {
    const codes = new Set(all.map((d) => d.code));
    for (const c of ["MH-PUN", "MH-NAG", "TN-CHN", "TN-MDU", "WB-KOL", "UP-LKO", DEFAULT_DISTRICT]) expect(codes.has(c)).toBe(true);
    expect(all.length).toBeGreaterThan(100);
  });
});

describe("matchesDistrict", () => {
  const noida = { code: "UP-GBN", name: "Gautam Buddh Nagar (Noida)", state: "Uttar Pradesh" };
  it("finds a district by its name, the city in brackets or the state, words in any order", () => {
    for (const q of ["noida", "NOIDA", "gautam", "uttar", "pradesh noida", "noida, uttar", ""]) expect(matchesDistrict(noida, q)).toBe(true);
  });
  it("needs every word to match", () => {
    for (const q of ["noida tamil", "pune"]) expect(matchesDistrict(noida, q)).toBe(false);
  });
});

describe("groupByState", () => {
  it("sorts states and the districts in each A to Z", () => {
    const groups = groupByState([
      { code: "TN-MDU", name: "Madurai", state: "Tamil Nadu" },
      { code: "MH-PUN", name: "Pune", state: "Maharashtra" },
      { code: "TN-CHN", name: "Chennai", state: "Tamil Nadu" },
      { code: "MH-NAG", name: "Nagpur", state: "Maharashtra" },
    ]);
    expect(groups.map((g) => g.value)).toEqual(["Maharashtra", "Tamil Nadu"]);
    expect(groups[0]!.items.map((d) => d.name)).toEqual(["Nagpur", "Pune"]);
    expect(groups[1]!.items.map((d) => d.name)).toEqual(["Chennai", "Madurai"]);
  });
});
