/** Complainant password reset from the e-mailed link (9 Dec 2026). */
import { getTranslations } from "next-intl/server";
import { ResetForm } from "@/components/person/auth-forms";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: (await getTranslations("person.reset"))("title") };
}

export default async function Page({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  return <ResetForm token={(await searchParams).token ?? ""} />;
}
