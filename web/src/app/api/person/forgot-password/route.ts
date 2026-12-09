/** POST /api/person/forgot-password (9 Dec 2026): always the same reply, sent before any lookup; the link is e-mailed afterwards. */
import { after } from "next/server";
import { ForgotRequest } from "@/contracts/person";
import { PERSON_LIMITS, personLimit } from "@/core/person/http";
import { requestPersonReset } from "@/core/person/service";
import { checkRateLimit, mongoRateLimitStore, rateKey } from "@/lib/ratelimit";
import { route } from "@/lib/route";

export const POST = route({ auth: "public", body: ForgotRequest, rateLimit: personLimit("forgot") }, async ({ body }) => {
  after(async () => {
    const r = await checkRateLimit(mongoRateLimitStore, rateKey("route", `person-forgot-email:${body.email}`), PERSON_LIMITS.forgot, Date.now());
    if (r.allowed) await requestPersonReset(body.email);
  });
  return Response.json({ ok: true }, { headers: { "cache-control": "no-store" } });
});
