/**
 * The stages a complaint moves through, on one line (9 Dec 2026). Passed stages are filled dots, the current one is
 * a ringed dot with its name in bold and "Now" in words (never colour alone), later ones are hollow. Vertical on
 * phones, horizontal from `sm` (`vertical` keeps it vertical everywhere, for narrow columns such as the home page's).
 * `current` -1 shows the line without a current stage (an explanation, not a case). The one status tracker on the
 * public and complainant side (home, My cases, the case page).
 */
export function StageLine({ labels, current, label, nowLabel, testId, vertical = false }: { labels: string[]; current: number; label?: string; nowLabel?: string; testId?: string; vertical?: boolean }) {
  // Breakpoint classes only apply when the line may turn horizontal.
  const h = (c: string) => (vertical ? "" : c);
  return (
    <ol aria-label={label} className={`grid ${h("sm:grid-cols-5")}`} data-testid={testId}>
      {labels.map((l, i) => {
        const passed = i < current;
        const now = i === current;
        const mark = passed ? "border-brand bg-brand" : now ? "border-brand bg-surface ring-4 ring-brand-soft" : "border-line bg-surface";
        const text = now ? "font-semibold text-ink" : passed ? "text-ink-2" : "text-ink-3";
        const connector = passed ? "bg-brand" : "bg-line";
        return (
          <li key={l} className={`relative flex items-start gap-3 pb-4 last:pb-0 ${h("sm:flex-col sm:gap-2.5 sm:pb-0 sm:pr-3")}`} aria-current={now ? "step" : undefined}>
            {i < labels.length - 1 && (
              <>
                <span aria-hidden className={`absolute left-[calc(0.5rem-1px)] top-5 bottom-0 w-0.5 ${h("sm:hidden")} ${connector}`} />
                <span aria-hidden className={`absolute left-5 right-0 top-[calc(0.5rem-1px)] hidden h-0.5 ${h("sm:block")} ${connector}`} />
              </>
            )}
            <span aria-hidden className={`relative size-4 shrink-0 rounded-full border-2 ${mark}`} />
            <span className={`text-sm leading-snug ${text}`}>
              {l}
              {now && nowLabel && (
                <>
                  <span className={h("sm:hidden")}> · </span>
                  <span className={`font-normal text-brand ${h("sm:block")}`}>{nowLabel}</span>
                </>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}
