/** GET /api/person/cases (9 Dec 2026): the signed-in person's complaints with status and support arranged. Never a score or band. */
import { personLimit, requirePerson } from "@/core/person/http";
import { myCases } from "@/core/person/service";
import { route } from "@/lib/route";

export const GET = route({ auth: "public", rateLimit: personLimit("other") }, async ({ req }) => ({ items: await myCases((await requirePerson(req)).subjectId) }));
