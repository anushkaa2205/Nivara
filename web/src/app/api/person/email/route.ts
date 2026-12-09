/** POST /api/person/email (9 Dec 2026): change of e-mail address, step 1. Needs the password; the code goes to the new address. */
import { EmailChangeRequest } from "@/contracts/person";
import { personLimit, requirePerson } from "@/core/person/http";
import { requestEmailChange } from "@/core/person/service";
import { route } from "@/lib/route";

export const POST = route({ auth: "public", body: EmailChangeRequest, rateLimit: personLimit("signUp") }, async ({ req, body }) => {
  await requestEmailChange((await requirePerson(req)).accountId, body);
  return { ok: true };
});
