/**
 * Home summaries (9 Dec 2026, docs/superpowers/specs/2026-12-09-home-summaries-design.md): counts only, at the top of
 * the counsellor's case queue and the police liaison's action requests. Filters are pure; the service runs them
 * against in-memory stand-ins for the models. Synthetic ids only.
 */
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { Types } from "mongoose";
import { beforeEach, describe, expect, it, vi } from "vitest";

const calls = vi.hoisted(() => ({ counts: [] as { model: string; filter: unknown }[], ownCases: [] as unknown[] }));
const counter = (model: string) => ({
  countDocuments: async (filter: unknown) => {
    calls.counts.push({ model, filter });
    return 1;
  },
});
vi.mock("@/models", () => ({
  Case: { ...counter("Case"), find: () => ({ distinct: async () => calls.ownCases }) },
  Recommendation: counter("Recommendation"),
  FollowUp: counter("FollowUp"),
  Referral: counter("Referral"),
}));

const { counsellorFilters, endOfIndiaDay, policeFilters } = await import("@/core/summary/filters");
const { mySummary } = await import("@/core/summary/service");
const { ForbiddenError } = await import("@/core/policies/serializers");

const NOW = new Date("2026-12-09T20:00:00.000Z"); // 01:30 on 10 Dec in India
const U = "a".repeat(24);
const D = "d".repeat(24);
const OPEN = ["PENDING", "ACCEPTED", "IN_PROGRESS"];

describe("summary filters", () => {
  it("today ends at the next India midnight", () => {
    expect(endOfIndiaDay(NOW).toISOString()).toBe("2026-12-10T18:30:00.000Z");
    expect(endOfIndiaDay(new Date("2026-12-09T10:00:00.000Z")).toISOString()).toBe("2026-12-09T18:30:00.000Z");
  });

  it("counsellor: own open High/Critical cases, proposals, follow-ups due by tonight (overdue included), open internal tasks", () => {
    const ids = [new Types.ObjectId("c".repeat(24)), new Types.ObjectId("e".repeat(24))];
    const f = counsellorFilters(new Types.ObjectId(U), ids, NOW);
    expect(f.highRisk).toEqual({ _id: { $in: ids }, status: { $in: ["NEW", "UNDER_REVIEW", "ACTION_TAKEN"] }, currentBand: { $in: ["HIGH", "CRITICAL"] } });
    expect(f.approvals).toEqual({ caseId: { $in: ids }, status: "PROPOSED" });
    expect(f.followUpsToday).toEqual({ assignedToId: new Types.ObjectId(U), status: "SCHEDULED", dueAt: { $lt: endOfIndiaDay(NOW) } });
    expect(f.supportTasks).toEqual({ caseId: { $in: ids }, targetRole: "COUNSELLOR", status: { $in: OPEN } });
  });

  it("a counsellor with no cases counts nothing (the list stays empty, it never widens)", () => {
    const f = counsellorFilters(new Types.ObjectId(U), [], NOW);
    expect(f.highRisk._id).toEqual({ $in: [] });
    expect(f.approvals.caseId).toEqual({ $in: [] });
    expect(f.supportTasks.caseId).toEqual({ $in: [] });
  });

  it("police: own role and district only; overdue never counts DONE or DECLINED", () => {
    const f = policeFilters(new Types.ObjectId(D), NOW);
    for (const k of ["new", "inProgress", "overdue"] as const) expect(f[k]).toMatchObject({ targetRole: "POLICE_LIAISON", districtId: new Types.ObjectId(D) });
    expect(f.new.status).toBe("PENDING");
    expect(f.inProgress.status).toEqual({ $in: ["ACCEPTED", "IN_PROGRESS"] });
    expect(f.overdue).toMatchObject({ status: { $in: OPEN }, dueAt: { $lt: NOW } });
  });
});

describe("mySummary", () => {
  beforeEach(() => {
    calls.counts = [];
    calls.ownCases = ["c1"];
  });

  it("counsellor: four counts, nothing else", async () => {
    const s = await mySummary({ id: U, role: "COUNSELLOR" }, NOW);
    expect(s).toEqual({ role: "COUNSELLOR", highRisk: 1, approvals: 1, followUpsToday: 1, supportTasks: 1, at: NOW.toISOString() });
    expect(calls.counts.map((c) => c.model).sort()).toEqual(["Case", "FollowUp", "Recommendation", "Referral"]);
  });

  it("police: three referral counts, and only the Referral collection is read", async () => {
    const s = await mySummary({ id: U, role: "POLICE_LIAISON", districtId: D }, NOW);
    expect(s).toEqual({ role: "POLICE_LIAISON", new: 1, inProgress: 1, overdue: 1, at: NOW.toISOString() });
    expect(new Set(calls.counts.map((c) => c.model))).toEqual(new Set(["Referral"]));
  });

  it("police with no district: zeros, and nothing is read", async () => {
    const s = await mySummary({ id: U, role: "POLICE_LIAISON", districtId: null }, NOW);
    expect(s).toEqual({ role: "POLICE_LIAISON", new: 0, inProgress: 0, overdue: 0, at: NOW.toISOString() });
    expect(calls.counts).toEqual([]);
  });

  it("operators and supervisors are refused", async () => {
    await expect(mySummary({ id: U, role: "OPERATOR" }, NOW)).rejects.toBeInstanceOf(ForbiddenError);
    await expect(mySummary({ id: U, role: "NHAA_SUPERVISOR" }, NOW)).rejects.toBeInstanceOf(ForbiddenError);
  });
});

describe("summary text", () => {
  it("every label exists in all five languages", () => {
    const keys = ["counsellorTitle", "highRisk", "approvals", "followUpsToday", "supportTasks", "policeLine"];
    for (const l of ["en", "hi", "mr", "ta", "bn"]) {
      const m = JSON.parse(readFileSync(resolve(__dirname, `../../messages/${l}.json`), "utf8")) as { staff: { summary?: Record<string, string> } };
      for (const k of keys) expect(m.staff.summary?.[k], `${l} ${k}`).toBeTruthy();
    }
  });
});
