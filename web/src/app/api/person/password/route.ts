/** POST /api/person/password (9 Dec 2026): change password while signed in; other browsers are signed out. */
import { PasswordChange } from "@/contracts/person";
import { personLimit, requirePerson } from "@/core/person/http";
import { changePersonPassword } from "@/core/person/service";
import { PERSON_COOKIE, endOtherSessions } from "@/core/person/session";
import { route } from "@/lib/route";

export const POST = route({ auth: "public", body: PasswordChange, rateLimit: personLimit("signIn") }, async ({ req, body }) => {
  const p = await requirePerson(req);
  await changePersonPassword(p.accountId, body.currentPassword, body.newPassword);
  await endOtherSessions(p.accountId, req.cookies.get(PERSON_COOKIE)?.value);
  return { ok: true };
});
