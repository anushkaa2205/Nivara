/** Complainant sign-up (9 Dec 2026): details, then the 6-digit code from the e-mail. */
import { redirect } from "next/navigation";
import { getTranslations } from "next-intl/server";
import { SignUpForm } from "@/components/person/auth-forms";
import { safeNext } from "@/lib/safe-next";
import { DEFAULT_DISTRICT } from "@/lib/portal-defaults";
import { listDistricts } from "@/core/portal/districts";
import { currentPerson } from "@/core/person/session";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: (await getTranslations("person.signUp"))("title") };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const q = await searchParams;
  if (await currentPerson()) redirect(safeNext(q.next));
  const districts = await listDistricts();
  const fallback = districts.some((d) => d.code === DEFAULT_DISTRICT) ? DEFAULT_DISTRICT : (districts[0]?.code ?? DEFAULT_DISTRICT);
  return <SignUpForm districts={districts} next={q.next} defaultDistrict={fallback} />;
}
