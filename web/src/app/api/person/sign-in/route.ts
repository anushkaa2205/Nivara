/** POST /api/person/sign-in (9 Dec 2026): e-mail and password; one error whether the address or the password is wrong. */
import { SignInRequest } from "@/contracts/person";
import { personLimit, signedIn } from "@/core/person/http";
import { signIn } from "@/core/person/service";
import { route } from "@/lib/route";

export const POST = route({ auth: "public", body: SignInRequest, rateLimit: personLimit("signIn") }, async ({ req, body }) => {
  const { accountId, language } = await signIn(body.email, body.password);
  return signedIn(req, accountId, language);
});
