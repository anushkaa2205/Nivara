import { describe, expect, it } from "vitest";
import { buildTimeline, type AuditRow, type TimelineInput } from "@/core/cases/timeline";
import { checkReopen, checkStageChange, REOPEN_TO } from "@/core/cases/transitions";

const T0 = new Date("2026-12-01T10:00:00Z");
const at = (min: number) => new Date(T0.getTime() + min * 60_000);
const SUP = "a".repeat(24);
const C1 = "b".repeat(24);
const C2 = "c".repeat(24);

let n = 0;
const row = (min: number, action: string, metadata: Record<string, unknown> | null = null, actorType = "USER", actorId: string | null = SUP): AuditRow => ({
  id: `r${++n}`,
  at: at(min),
  actorType,
  actorId,
  action,
  metadata,
});

const input = (audit: AuditRow[], extra: Partial<TimelineInput> = {}): TimelineInput => ({
  caseId: "d".repeat(24),
  caseCreatedAt: at(0),
  registeredAt: null,
  audit,
  assessments: [],
  ...extra,
});

describe("stage changes by hand (Phase C)", () => {
  it("a closed case cannot leave Closed by a plain stage change", () => {
    expect(checkStageChange("CLOSED", "UNDER_REVIEW")).toMatchObject({ ok: false, code: "INVALID_TRANSITION" });
    expect(checkStageChange("CLOSED", "CLOSED")).toEqual({ ok: true });
  });
  it("open cases can be set to any stage, closing included", () => {
    for (const from of ["NEW", "UNDER_REVIEW", "ACTION_TAKEN", "FOLLOW_UP_SCHEDULED"] as const) {
      expect(checkStageChange(from, "CLOSED")).toEqual({ ok: true });
      expect(checkStageChange(from, "UNDER_REVIEW")).toEqual({ ok: true });
    }
  });
  it("only a closed case can be reopened, and it goes back to Being reviewed", () => {
    expect(checkReopen("CLOSED")).toEqual({ ok: true });
    expect(checkReopen("UNDER_REVIEW")).toMatchObject({ ok: false });
    expect(REOPEN_TO).toBe("UNDER_REVIEW");
  });
});

describe("case timeline", () => {
  it("is oldest first and starts with the case being created", () => {
    const tl = buildTimeline(input([row(5, "case.view"), row(2, "complaint.save", { organised: true }, "API_CLIENT", "portal")].sort((a, b) => a.at.getTime() - b.at.getTime())), "STAFF");
    expect(tl.map((e) => e.kind)).toEqual(["CASE_CREATED", "REGISTERED", "OPENED"]);
    expect(tl[1]!.actor.kind).toBe("COMPLAINANT");
  });

  it("tells an assignment from a reassignment, and an unassignment resets it", () => {
    const tl = buildTimeline(
      input([
        row(1, "case.assign", { counsellorId: C1, rule: "LEAST_LOADED", trigger: "NEW_CASE" }, "SYSTEM", "allocation"),
        row(2, "case.assign", { counsellorId: C2, rule: "MANUAL", trigger: "MANUAL" }),
        row(3, "case.unassign", { counsellorId: C2, reason: "OFF_DUTY" }, "SYSTEM", "allocation"),
        row(4, "case.assign", { counsellorId: C1, rule: "LEAST_LOADED", trigger: "SWEEP" }, "SYSTEM", "allocation"),
      ]),
      "STAFF",
    );
    const kinds = tl.filter((e) => e.kind !== "CASE_CREATED").map((e) => [e.kind, e.from, e.to, e.actor.kind]);
    expect(kinds).toEqual([
      ["ASSIGNED", null, C1, "SYSTEM"],
      ["REASSIGNED", C1, C2, "STAFF"],
      ["UNASSIGNED", C2, null, "SYSTEM"],
      ["ASSIGNED", null, C1, "SYSTEM"],
    ]);
  });

  it("shows each staff member opening the case once", () => {
    const other = "e".repeat(24);
    const tl = buildTimeline(input([row(1, "case.view"), row(2, "case.view"), row(3, "case.view", null, "USER", other)]), "STAFF");
    expect(tl.filter((e) => e.kind === "OPENED").map((e) => e.actor.id)).toEqual([SUP, other]);
  });

  it("records stage changes with previous and new values, and a manual close as Closed", () => {
    const tl = buildTimeline(
      input([
        row(1, "case.stage.auto", { fromStatus: "NEW", toStatus: "UNDER_REVIEW", trigger: "CASE_OPENED" }),
        row(2, "case.update", { fromStatus: "UNDER_REVIEW", toStatus: "UNDER_REVIEW", assignedChanged: true }),
        row(3, "case.update", { fromStatus: "UNDER_REVIEW", toStatus: "CLOSED", assignedChanged: false }),
        row(4, "case.reopen", { fromStatus: "CLOSED", toStatus: "UNDER_REVIEW", reopenCount: 1 }),
      ]),
      "STAFF",
    );
    expect(tl.slice(1).map((e) => [e.kind, e.from, e.to])).toEqual([
      ["STATUS_CHANGED", "NEW", "UNDER_REVIEW"],
      ["CLOSED", "UNDER_REVIEW", "CLOSED"],
      ["REOPENED", "CLOSED", "UNDER_REVIEW"],
    ]);
  });

  it("adds the first assessment and each band change, not every assessment", () => {
    const tl = buildTimeline(
      input([], {
        assessments: [
          { id: "a1", at: at(1), band: "LOW" },
          { id: "a2", at: at(2), band: "LOW" },
          { id: "a3", at: at(3), band: "HIGH" },
        ],
      }),
      "STAFF",
    );
    expect(tl.slice(1).map((e) => [e.kind, e.from, e.to])).toEqual([
      ["ASSESSED", null, "LOW"],
      ["BAND_CHANGED", "LOW", "HIGH"],
    ]);
  });

  it("registers once, even if the complaint was saved twice, and falls back to complaintAt", () => {
    expect(buildTimeline(input([row(1, "complaint.save", {}, "API_CLIENT"), row(2, "complaint.save", {}, "API_CLIENT")]), "STAFF").filter((e) => e.kind === "REGISTERED")).toHaveLength(1);
    const old = buildTimeline(input([], { registeredAt: at(9) }), "COMPLAINANT");
    expect(old.map((e) => e.kind)).toEqual(["REGISTERED"]);
  });

  it("keeps follow-ups, support decisions and overrides for staff", () => {
    const tl = buildTimeline(
      input([
        row(1, "recommendation.decide", { decision: "APPROVE", type: "COUNSELLING" }),
        row(2, "followup.create", { followUpId: "f1", channel: "VOICE_CALL" }),
        row(3, "followup.update", { followUpId: "f1", status: "DONE" }),
        row(4, "band.override", { fromBand: "LOW", toBand: "HIGH" }),
        row(5, "safety.override", { overridesFired: 1, band: "CRITICAL" }, "SYSTEM", null),
        row(6, "transcript.view"),
      ]),
      "STAFF",
    );
    expect(tl.slice(1).map((e) => e.kind)).toEqual(["SUPPORT_DECIDED", "FOLLOW_UP_SCHEDULED", "FOLLOW_UP_DONE", "BAND_OVERRIDE", "SAFETY_OVERRIDE"]);
  });

  it("never carries text, only codes", () => {
    const tl = buildTimeline(input([row(1, "case.unassign", { counsellorId: C1, reason: "MANUAL", note: { nested: "x" } })]), "STAFF");
    expect(tl[1]!.detail).toEqual({ reason: "MANUAL" });
  });

  it("shows the complainant only safe kinds: no names, no scores, no views, the first assignment only (rule 1)", () => {
    const tl = buildTimeline(
      input(
        [
          row(1, "complaint.save", {}, "API_CLIENT", "portal"),
          row(2, "safety.override", { band: "CRITICAL" }, "SYSTEM", null),
          row(3, "case.assign", { counsellorId: C1, rule: "LEAST_LOADED", trigger: "NEW_CASE" }, "SYSTEM", "allocation"),
          row(4, "case.view", null, "USER", C1),
          row(5, "case.assign", { counsellorId: C2, rule: "MANUAL", trigger: "MANUAL" }),
          row(6, "case.stage.auto", { fromStatus: "NEW", toStatus: "UNDER_REVIEW", trigger: "CASE_OPENED" }, "USER", C1),
          row(7, "recommendation.decide", { decision: "APPROVE", type: "COUNSELLING" }),
          row(8, "band.override", { fromBand: "LOW", toBand: "HIGH" }),
          row(9, "case.update", { fromStatus: "UNDER_REVIEW", toStatus: "CLOSED" }),
        ],
        { assessments: [{ id: "a1", at: at(1), band: "CRITICAL" }] },
      ),
      "COMPLAINANT",
    );
    expect(tl.map((e) => e.kind)).toEqual(["REGISTERED", "ASSIGNED", "STATUS_CHANGED", "CLOSED"]);
    const json = JSON.stringify(tl);
    for (const banned of [C1, C2, SUP, "CRITICAL", "HIGH", "LOW", "COUNSELLING", "LEAST_LOADED", "allocation"]) expect(json).not.toContain(banned);
    expect(tl.every((e) => e.actor.id === null && Object.keys(e.detail).length === 0)).toBe(true);
  });

  it("shows the complainant their registration first, even when the case was assigned while they were writing", () => {
    const tl = buildTimeline(
      input([
        row(1, "case.assign", { counsellorId: C1, rule: "LEAST_LOADED", trigger: "NEW_CASE" }, "SYSTEM", "allocation"),
        row(2, "complaint.save", {}, "API_CLIENT", "portal"),
        row(3, "case.stage.auto", { fromStatus: "NEW", toStatus: "UNDER_REVIEW", trigger: "CASE_OPENED" }, "USER", C1),
      ]),
      "COMPLAINANT",
    );
    expect(tl.map((e) => e.kind)).toEqual(["REGISTERED", "ASSIGNED", "STATUS_CHANGED"]);
    // Staff still see the true order.
    const staff = buildTimeline(input([row(1, "case.assign", { counsellorId: C1 }, "SYSTEM", "allocation"), row(2, "complaint.save", {}, "API_CLIENT", "portal")]), "STAFF");
    expect(staff.map((e) => e.kind)).toEqual(["CASE_CREATED", "ASSIGNED", "REGISTERED"]);
  });
});
