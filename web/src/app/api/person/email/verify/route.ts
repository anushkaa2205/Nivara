/** POST /api/person/email/verify (9 Dec 2026): change of e-mail address, step 2 (the code from the new address). */
import { EmailChangeVerify } from "@/contracts/person";
import { personLimit, requirePerson } from "@/core/person/http";
import { verifyEmailChange } from "@/core/person/service";
import { route } from "@/lib/route";

export const POST = route({ auth: "public", body: EmailChangeVerify, rateLimit: personLimit("verify") }, async ({ req, body }) =>
  verifyEmailChange((await requirePerson(req)).accountId, body.code),
);
