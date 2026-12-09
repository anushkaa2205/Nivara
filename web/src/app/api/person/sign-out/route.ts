/** POST /api/person/sign-out (9 Dec 2026): ends this browser's session. Also sent by Quick exit (as a beacon) and by the idle timer. */
import { personLimit, signedOut } from "@/core/person/http";
import { PERSON_COOKIE, endSession } from "@/core/person/session";
import { route } from "@/lib/route";

export const POST = route({ auth: "public", rateLimit: personLimit("other") }, async ({ req }) => {
  await endSession(req.cookies.get(PERSON_COOKIE)?.value);
  return signedOut(req);
});
