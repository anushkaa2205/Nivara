/** POST /api/person/sign-up (9 Dec 2026): checks the details and e-mails a 6-digit code. Same reply whether or not the address already has an account. */
import { SignUpRequest } from "@/contracts/person";
import { personLimit } from "@/core/person/http";
import { startSignUp } from "@/core/person/service";
import { route } from "@/lib/route";

export const POST = route({ auth: "public", body: SignUpRequest, rateLimit: personLimit("signUp") }, async ({ body }) => {
  await startSignUp(body);
  return { ok: true };
});
