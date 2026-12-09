"use client";

/**
 * The help assistant (9 Dec 2026): a round launcher fixed to the bottom-right of every complainant page opens a chat
 * panel over the page, without leaving it. The panel stays mounted while closed, so the conversation survives
 * closing and opening, and moving between pages of the same area (it lives in the layouts).
 *
 * Answers:
 *  - a question chip, or words that suggest danger: the written answer at once (danger never reaches a model);
 *  - a typed question: POST /api/assistant, which may return an AI-written answer grounded in the written answers
 *    and checked on the server (Anushka's exception to rule 2; see core/assistant/service.ts), labelled as AI;
 *    otherwise a written answer. If the request fails, the written answer that matches is shown.
 * Buttons under an answer (Register, My cases, Call 14566 / 112) always come from the written topics.
 */
import Link from "next/link";
import { Maximize2, MessageCircleQuestion, Minimize2, Phone, SendHorizontal, Sparkles, X } from "lucide-react";
import { useLocale } from "next-intl";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { AssistantAnswer, ASSISTANT_MAX_QUESTION } from "@/contracts/assistant";
import { DANGER_TOPIC, matchTopic, type HelpAction, type HelpTopic } from "@/lib/help-assistant";
import type { HelpAssistantText } from "./help-topics";

type Entry =
  | { from: "you"; text: string }
  | { from: "bot"; kind: "greeting" }
  | { from: "bot"; kind: "written" | "danger"; topicId: string | null }
  | { from: "bot"; kind: "ai"; answer: string; topicIds: string[] };

const ACTION_CLASS: Record<HelpAction["tone"], string> = {
  primary: "btn btn-primary btn-sm",
  secondary: "btn btn-secondary btn-sm",
  danger: "btn btn-danger btn-sm",
};

function ActionLink({ action }: { action: HelpAction }) {
  const phone = action.href.startsWith("tel:");
  const content = (
    <>
      {phone && <Phone className="size-3.5" aria-hidden />}
      {action.label}
    </>
  );
  return phone ? (
    <a href={action.href} className={`${ACTION_CLASS[action.tone]} gap-1.5`}>
      {content}
    </a>
  ) : (
    <Link href={action.href} className={ACTION_CLASS[action.tone]}>
      {content}
    </Link>
  );
}

function Actions({ actions }: { actions: HelpAction[] }) {
  const unique = [...new Map(actions.map((a) => [a.href, a])).values()];
  if (!unique.length) return null;
  return (
    <div className="mt-3 flex flex-wrap gap-2">
      {unique.map((a) => (
        <ActionLink key={a.href} action={a} />
      ))}
    </div>
  );
}

/** Asks the server; any failure gives the written answer that matches. */
async function fetchAnswer(question: string, language: string, fallback: () => Entry): Promise<Entry> {
  try {
    const res = await fetch("/api/assistant", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ question, language }),
      signal: AbortSignal.timeout(15_000),
    });
    if (!res.ok) return fallback();
    const parsed = AssistantAnswer.safeParse(await res.json());
    if (!parsed.success) return fallback();
    const a = parsed.data;
    return a.kind === "ai" ? { from: "bot", kind: "ai", answer: a.answer, topicIds: a.topicIds } : { from: "bot", kind: a.kind, topicId: a.topicId };
  } catch {
    return fallback();
  }
}

export function HelpAssistant({
  text,
  topics,
  dangerWords,
  offset = "page",
}: {
  text: HelpAssistantText;
  topics: HelpTopic[];
  dangerWords: string[];
  /** "journey": lifted above the complaint journey's sticky Back / Continue bar on phones and tablets */
  offset?: "page" | "journey";
}) {
  const locale = useLocale();
  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [entries, setEntries] = useState<Entry[]>([{ from: "bot", kind: "greeting" }]);
  const [draft, setDraft] = useState("");
  const [pending, setPending] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const logRef = useRef<HTMLDivElement>(null);
  const launcherRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const titleId = useId();
  const panelId = useId();
  const byId = new Map(topics.map((t) => [t.id, t]));

  // Topics already answered drop out of the suggestions; the danger question always stays offered.
  const answered = new Set(entries.flatMap((e) => (e.from === "bot" && "topicId" in e && e.topicId ? [e.topicId] : [])));
  const suggestions = topics.filter((t) => t.id === DANGER_TOPIC || !answered.has(t.id));
  const firstTurn = entries.length === 1;

  useEffect(() => {
    if (open) inputRef.current?.focus();
    else if (returnFocus.current) {
      returnFocus.current = false;
      launcherRef.current?.focus();
    }
  }, [open]);

  useEffect(() => {
    const log = logRef.current;
    if (log) log.scrollTop = log.scrollHeight;
  }, [entries, pending]);

  function close() {
    returnFocus.current = true;
    setOpen(false);
  }

  function choose(topic: HelpTopic) {
    setEntries((e) => [...e, { from: "you", text: topic.question }, { from: "bot", kind: topic.urgent ? "danger" : "written", topicId: topic.id }]);
  }

  async function submit(e: FormEvent) {
    e.preventDefault();
    const q = draft.trim().slice(0, ASSISTANT_MAX_QUESTION);
    if (!q || pending) return;
    setDraft("");
    setEntries((list) => [...list, { from: "you", text: q }]);
    const local = matchTopic(q, topics, dangerWords);
    if (local === DANGER_TOPIC) {
      // Danger: the written answer at once; nothing is sent.
      setEntries((list) => [...list, { from: "bot", kind: "danger", topicId: DANGER_TOPIC }]);
      return;
    }
    setPending(true);
    const answer = await fetchAnswer(q, locale, () => ({ from: "bot", kind: "written", topicId: local }));
    setEntries((list) => [...list, answer]);
    setPending(false);
  }

  const lift = offset === "journey";
  const launcherPos = lift ? "bottom-24 right-4 sm:right-6 lg:bottom-6" : "bottom-4 right-4 sm:bottom-6 sm:right-6";
  const panelPos = lift ? "sm:bottom-[11rem] lg:bottom-24" : "sm:bottom-24";
  const panelSize = expanded
    ? "sm:w-[min(40rem,calc(100vw-3rem))] sm:h-[min(52rem,calc(100dvh-8rem))]"
    : "sm:w-[25rem] sm:h-[min(38rem,calc(100dvh-8rem))]";

  return (
    <>
      <button
        ref={launcherRef}
        type="button"
        onClick={() => (open ? close() : setOpen(true))}
        aria-expanded={open}
        aria-controls={panelId}
        aria-label={open ? text.close : text.open}
        title={open ? text.close : text.open}
        className={`fixed z-[56] grid size-14 place-items-center rounded-full bg-brand text-white shadow-raise transition-[background-color,transform] duration-150 hover:bg-brand-deep focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[var(--ring)] active:scale-95 ${launcherPos} ${open ? "max-sm:hidden" : ""}`}
        data-testid="help-assistant-open"
      >
        {open ? <X className="size-6" aria-hidden /> : <MessageCircleQuestion className="size-6" aria-hidden />}
      </button>

      <section
        id={panelId}
        role="dialog"
        aria-modal="false"
        aria-labelledby={titleId}
        aria-hidden={!open}
        inert={!open}
        onKeyDown={(e) => e.key === "Escape" && close()}
        className={`fixed inset-x-0 bottom-0 z-[55] flex h-[min(38rem,88dvh)] origin-bottom-right flex-col overflow-hidden rounded-t-2xl border border-line bg-surface shadow-raise sm:inset-x-auto sm:right-6 sm:rounded-2xl motion-safe:duration-200 ${panelPos} ${panelSize} ${
          // Visibility animates only on close (so the panel fades out); on open it is visible at once and can take focus.
          open ? "visible scale-100 opacity-100 motion-safe:transition-[opacity,transform,width,height]" : "invisible pointer-events-none translate-y-2 scale-95 opacity-0 motion-safe:transition-[opacity,transform,width,height,visibility]"
        }`}
        data-testid="help-assistant"
        data-open={open}
      >
        <header className="flex items-start gap-3 border-b border-line px-4 py-3.5">
          <span className="mt-0.5 grid size-9 shrink-0 place-items-center rounded-full bg-brand-soft text-brand-deep" aria-hidden>
            <MessageCircleQuestion className="size-5" />
          </span>
          <div className="min-w-0 flex-1">
            <h2 id={titleId} className="font-semibold text-ink">
              {text.title}
            </h2>
            <p className="text-sm text-ink-3">{text.subtitle}</p>
          </div>
          <button
            type="button"
            onClick={() => setExpanded((x) => !x)}
            className="hidden size-9 shrink-0 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink sm:grid"
            aria-label={expanded ? text.collapse : text.expand}
            title={expanded ? text.collapse : text.expand}
            data-testid="help-assistant-expand"
          >
            {expanded ? <Minimize2 className="size-4" aria-hidden /> : <Maximize2 className="size-4" aria-hidden />}
          </button>
          <button type="button" onClick={close} className="grid size-9 shrink-0 place-items-center rounded-lg text-ink-3 transition-colors hover:bg-surface-2 hover:text-ink" aria-label={text.close} data-testid="help-assistant-close">
            <X className="size-5" aria-hidden />
          </button>
        </header>

        <div ref={logRef} className="flex-1 space-y-3 overflow-y-auto overscroll-contain bg-paper px-4 py-4" role="log" aria-live="polite" aria-busy={pending} data-testid="help-assistant-log">
          {entries.map((entry, i) => {
            if (entry.from === "you")
              return (
                <div key={i} className="flex justify-end">
                  <p className="max-w-[85%] whitespace-pre-wrap break-words rounded-2xl rounded-br-md bg-brand px-3.5 py-2 text-body-sm text-white">
                    <span className="sr-only">{text.you}: </span>
                    {entry.text}
                  </p>
                </div>
              );
            if (entry.kind === "greeting")
              return (
                <div key={i} className="max-w-[92%] rounded-2xl rounded-bl-md border border-line bg-surface px-3.5 py-2.5 text-body-sm leading-relaxed text-ink-2" data-testid="help-assistant-greeting">
                  <span className="sr-only">{text.bot}: </span>
                  {text.greeting}
                </div>
              );
            if (entry.kind === "ai") {
              const sources = entry.topicIds.map((id) => byId.get(id)).filter((t): t is HelpTopic => !!t);
              return (
                <div key={i} className="max-w-[92%]" data-testid="help-assistant-answer" data-kind="ai" data-topic={entry.topicIds[0] ?? "none"}>
                  <div className="rounded-2xl rounded-bl-md border border-line bg-surface px-3.5 py-2.5 text-body-sm text-ink">
                    <span className="sr-only">{text.bot}: </span>
                    <p className="whitespace-pre-wrap leading-relaxed text-ink-2">{entry.answer}</p>
                    <Actions actions={sources.flatMap((t) => t.actions)} />
                    <p className="mt-2.5 flex items-start gap-1.5 border-t border-line pt-2 text-xs leading-snug text-ink-3" data-testid="help-assistant-ai-label">
                      <Sparkles className="mt-px size-3.5 shrink-0" aria-hidden />
                      {text.aiLabel}
                    </p>
                  </div>
                </div>
              );
            }
            const topic = entry.topicId ? byId.get(entry.topicId) : undefined;
            const urgent = entry.kind === "danger" || topic?.urgent === true;
            return (
              <div key={i} className="max-w-[92%]" data-testid="help-assistant-answer" data-kind={entry.kind} data-topic={entry.topicId ?? "none"}>
                <div className={`rounded-2xl rounded-bl-md border px-3.5 py-2.5 text-body-sm ${urgent ? "border-danger/40 bg-danger-soft text-ink" : "border-line bg-surface text-ink"}`}>
                  <span className="sr-only">{text.bot}: </span>
                  {topic && <p className="mb-1 font-semibold">{topic.question}</p>}
                  <p className="leading-relaxed text-ink-2">{topic ? topic.answer : text.fallback}</p>
                  <Actions actions={topic ? topic.actions : (byId.get("person")?.actions ?? [])} />
                </div>
              </div>
            );
          })}

          {pending && (
            <div className="flex w-fit items-center gap-1.5 rounded-2xl rounded-bl-md border border-line bg-surface px-3.5 py-3" data-testid="help-assistant-thinking">
              <span className="sr-only">{text.thinking}</span>
              {[0, 150, 300].map((d) => (
                <span key={d} className="size-1.5 rounded-full bg-ink-3 motion-safe:animate-pulse" style={{ animationDelay: `${d}ms` }} aria-hidden />
              ))}
            </div>
          )}

          {suggestions.length > 0 && !pending && (
            <div className="pt-1" data-testid="help-assistant-suggestions">
              {!firstTurn && <p className="mb-2 text-[0.6875rem] font-medium uppercase tracking-[0.08em] text-ink-3">{text.more}</p>}
              <div className="flex flex-wrap gap-2">
                {(firstTurn ? suggestions : suggestions.slice(0, 5)).map((t) => (
                  <button
                    key={t.id}
                    type="button"
                    onClick={() => choose(t)}
                    className={`rounded-full border px-3 py-1.5 text-left text-sm transition-colors ${t.urgent ? "border-danger/40 text-danger hover:bg-danger-soft" : "border-line bg-surface text-ink-2 hover:border-brand hover:text-brand-deep"}`}
                    data-testid={`help-topic-${t.id}`}
                  >
                    {t.question}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>

        <form onSubmit={submit} className="border-t border-line bg-surface px-3 pb-3 pt-2.5">
          <div className="flex items-center gap-2">
            <input
              ref={inputRef}
              value={draft}
              onChange={(e) => setDraft(e.target.value)}
              maxLength={ASSISTANT_MAX_QUESTION}
              placeholder={text.placeholder}
              aria-label={text.placeholder}
              autoComplete="off"
              className="field min-h-11 flex-1"
              data-testid="help-assistant-input"
            />
            <button type="submit" disabled={!draft.trim() || pending} className="btn btn-primary min-h-11 px-3" aria-label={text.send} data-testid="help-assistant-send">
              <SendHorizontal className="size-4" aria-hidden />
            </button>
          </div>
          <p className="mt-2 text-xs leading-snug text-ink-3">{text.note}</p>
        </form>
      </section>
    </>
  );
}
