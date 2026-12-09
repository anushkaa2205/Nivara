/** Complainant "forgot password" (9 Dec 2026). */
import { getTranslations } from "next-intl/server";
import { ForgotForm } from "@/components/person/auth-forms";

export async function generateMetadata() {
  return { title: (await getTranslations("person.forgot"))("title") };
}

export default function Page() {
  return <ForgotForm />;
}
