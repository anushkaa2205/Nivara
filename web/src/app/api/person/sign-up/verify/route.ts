/** POST /api/person/sign-up/verify (9 Dec 2026): the right code creates the account and signs the person in. */
import { VerifyRequest } from "@/contracts/person";
import { personLimit, signedIn } from "@/core/person/http";
import { verifySignUp } from "@/core/person/service";
import { route } from "@/lib/route";

export const POST = route({ auth: "public", body: VerifyRequest, rateLimit: personLimit("verify") }, async ({ req, body }) => {
  const { accountId, language } = await verifySignUp(body.email, body.code);
  return signedIn(req, accountId, language);
});
