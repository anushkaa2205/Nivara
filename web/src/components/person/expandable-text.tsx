"use client";

/**
 * A long piece of the person's own text, shown in full or folded to its first lines (10 Dec 2026). Used on the
 * person's case page for the account they registered, word for word. Folded only when the server says the text is
 * long; screen readers always get the whole text (folding only clips it visually).
 */
import { useId, useState } from "react";
import { ChevronDown } from "lucide-react";

export function ExpandableText({
  text,
  collapsible,
  showAll,
  showLess,
  className,
  testId,
}: {
  text: string;
  collapsible: boolean;
  showAll: string;
  showLess: string;
  className?: string;
  testId?: string;
}) {
  const [open, setOpen] = useState(!collapsible);
  const id = useId();
  return (
    <div>
      <div id={id} className={open ? undefined : "relative max-h-64 overflow-hidden"}>
        <p className={className} data-testid={testId}>
          {text}
        </p>
        {!open && <div aria-hidden className="pointer-events-none absolute inset-x-0 bottom-0 h-20 bg-linear-to-t from-surface to-transparent" />}
      </div>
      {collapsible && (
        <button
          type="button"
          aria-expanded={open}
          aria-controls={id}
          onClick={() => setOpen((o) => !o)}
          className="-ml-1 mt-2 inline-flex min-h-11 items-center gap-1.5 rounded-lg px-1 text-body-sm font-medium text-brand hover:text-brand-deep"
        >
          {open ? showLess : showAll}
          <ChevronDown className={`size-4 motion-safe:transition-transform ${open ? "rotate-180" : ""}`} aria-hidden />
        </button>
      )}
    </div>
  );
}
