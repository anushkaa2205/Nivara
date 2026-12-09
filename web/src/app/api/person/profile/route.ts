/** GET / PUT /api/person/profile (9 Dec 2026): the signed-in person's profile. The phone number is fixed once a complaint is filed. */
import { ProfileUpdate } from "@/contracts/person";
import { personLimit, requirePerson } from "@/core/person/http";
import { getProfile, updateProfile } from "@/core/person/service";
import { route } from "@/lib/route";

export const GET = route({ auth: "public", rateLimit: personLimit("other") }, async ({ req }) => getProfile((await requirePerson(req)).accountId));

export const PUT = route({ auth: "public", body: ProfileUpdate, rateLimit: personLimit("other") }, async ({ req, body }) =>
  updateProfile((await requirePerson(req)).accountId, body),
);
