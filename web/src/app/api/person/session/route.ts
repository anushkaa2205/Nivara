/**
 * /api/person/session (9 Dec 2026). GET: whether this browser is signed in and until when, without counting as
 * activity. POST: the page saw activity (typing, speaking, scrolling); moves the idle limit on.
 */
import { personLimit } from "@/core/person/http";
import { personFromRequest } from "@/core/person/session";
import { route } from "@/lib/route";

export const GET = route({ auth: "public", rateLimit: personLimit("other") }, async ({ req }) => {
  const p = await personFromRequest(req, false);
  return Response.json(p ? { signedIn: true, idleUntil: p.idleUntil.toISOString() } : { signedIn: false }, { headers: { "cache-control": "no-store" } });
});

export const POST = route({ auth: "public", rateLimit: personLimit("other") }, async ({ req }) => {
  const p = await personFromRequest(req, true);
  return Response.json(p ? { signedIn: true, idleUntil: p.idleUntil.toISOString() } : { signedIn: false }, { headers: { "cache-control": "no-store" } });
});
