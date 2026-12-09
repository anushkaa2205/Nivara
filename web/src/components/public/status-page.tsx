/**
 * The look of the 404 and error pages (9 Dec 2026): the help bar (14566, 112, language, Quick exit) stays on top, then
 * one calm, left-aligned column on the warm paper. No hooks, so both the server 404 page and the client error page use
 * it; they pass the text in, already translated.
 */
import { HelpStrip } from "@/components/theme/help-strip";
import { SiteTheme } from "@/components/theme/world";

export function StatusPage({
  eyebrow,
  title,
  body,
  help,
  actions,
  testId,
}: {
  eyebrow: string;
  title: string;
  body: string;
  help?: string;
  actions: React.ReactNode;
  testId: string;
}) {
  return (
    <SiteTheme>
      <HelpStrip width="max-w-5xl" />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col px-4 py-16 md:px-8 md:py-28" data-testid={testId}>
        <div className="max-w-xl">
          <p className="eyebrow">{eyebrow}</p>
          <h1 className="display mt-3 text-3xl text-ink md:text-[2.5rem] md:leading-[1.1]">{title}</h1>
          <p className="mt-4 text-lg text-ink-2">{body}</p>
          {help && <p className="mt-6 border-t border-line pt-5 text-ink-2">{help}</p>}
          <div className="mt-8 flex flex-wrap gap-3">{actions}</div>
        </div>
      </main>
    </SiteTheme>
  );
}
