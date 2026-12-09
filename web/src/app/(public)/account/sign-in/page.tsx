/** Complainant sign-in (9 Dec 2026). A signed-in person goes straight on. */
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SignInForm } from "@/components/person/auth-forms";
import { safeNext } from "@/lib/safe-next";
import { currentPerson } from "@/core/person/session";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: (await getTranslations("person.signIn"))("title") };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string; expired?: string; ended?: string; notice?: string }> }) {
  const q = await searchParams;
  if (await currentPerson()) redirect(safeNext(q.next));
  const notice = q.expired ? "expired" : q.ended ? "ended" : q.notice === "reset" ? "reset" : null;
  return <SignInForm next={q.next} notice={notice} />;
}
