/**
 * GET /api/v1/staff/me/summary (home summaries, 9 Dec 2026): counts at the top of the counsellor's case queue and
 * the police liaison's action requests. Authorised inside the service with core/policies (own cases for
 * counsellors, own role and district for the police). `referral.list` is held by exactly the counsellor, the police
 * liaison and the supervisor, so operators get 403 here; the service refuses supervisors.
 */
import { mySummary } from "@/core/summary/service";
import { route } from "@/lib/route";

export const GET = route({ auth: "staff", action: "referral.list" }, async ({ user }) => mySummary(user));
