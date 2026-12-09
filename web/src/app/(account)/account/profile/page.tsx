/**
 * The complainant's profile (9 Dec 2026), in the account area: who they are at the top, then one card per part.
 * Polished 9 Dec 2026 (Nivara look): the name in the display face beside soft initials, in a shorter header.
 */
import { getFormatter, getTranslations } from "next-intl/server";
import { redirect } from "next/navigation";
import { initialsOf } from "@/lib/initials";
import { ProfileForm } from "@/components/person/profile-form";
import { listDistricts } from "@/core/portal/districts";
import { getProfile } from "@/core/person/service";
import { currentPerson } from "@/core/person/session";

export const dynamic = "force-dynamic";

export async function generateMetadata() {
  return { title: (await getTranslations("person.profile"))("title") };
}

export default async function Page() {
  const p = await currentPerson();
  if (!p) redirect("/account/sign-in?next=/account/profile");
  const [profile, districts, t, format] = await Promise.all([getProfile(p.accountId), listDistricts(), getTranslations("person.profile"), getFormatter()]);
  // Never print "Invalid Date": an account without a creation time simply shows no "member since".
  const since = new Date(profile.memberSince);
  const memberSince = Number.isNaN(since.getTime()) ? null : t("memberSince", { date: format.dateTime(since, { month: "long", year: "numeric" }) });
  return (
    <main className="flex flex-1 flex-col" data-testid="profile-page">
      <header className="border-b border-line bg-surface">
        <div className="mx-auto flex w-full max-w-5xl items-start gap-4 px-4 py-8 sm:gap-5 md:px-8 md:py-10">
          <span className="mt-0.5 grid size-14 shrink-0 place-items-center rounded-full bg-brand-soft text-lg font-semibold text-brand-deep" aria-hidden>
            {initialsOf(profile.fullName)}
          </span>
          <div className="min-w-0">
            <h1 className="display truncate text-[2rem] text-ink md:text-[2.5rem]">{profile.fullName}</h1>
            <p className="mt-1.5 flex flex-col text-body-sm text-ink-2 sm:flex-row sm:flex-wrap sm:gap-x-2">
              <span className="[overflow-wrap:anywhere]">{profile.email}</span>
              {memberSince && (
                <>
                  <span aria-hidden className="hidden text-ink-3 sm:inline">
                    ·
                  </span>
                  <span>{memberSince}</span>
                </>
              )}
            </p>
            <p className="mt-2 max-w-prose text-body-sm leading-relaxed text-ink-2">{t("lead")}</p>
          </div>
        </div>
      </header>
      <div className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 md:px-8 md:py-10">
        <ProfileForm initial={profile} districts={districts} />
      </div>
    </main>
  );
}
