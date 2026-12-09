/** POST /api/person/reset-password (9 Dec 2026): uses the e-mailed link once; every session of the account ends. */
import { ResetRequest } from "@/contracts/person";
import { personLimit } from "@/core/person/http";
import { resetPersonPassword } from "@/core/person/service";
import { route } from "@/lib/route";

export const POST = route({ auth: "public", body: ResetRequest, rateLimit: personLimit("verify") }, async ({ body }) => {
  await resetPersonPassword(body.token, body.password);
  return { ok: true };
});
