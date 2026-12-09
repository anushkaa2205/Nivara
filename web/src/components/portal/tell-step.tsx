"use client";

/**
 * Step 2, "Tell us what happened." (4 Dec 2026, plan §6.3). The narrative comes first: one large box for
 * the person's own words, with three ways in: Write, Speak and Attach (preview only, never sent). Speak
 * (live captions since 4 Dec 2026) writes into this same box as the person talks: unconfirmed words show
 * grey at the end, confirmed words become part of the text. The box is read-only only while listening;
 * paused or stopped, everything in it can be edited. The box is the single source of truth. Nothing is sent while the
 * person types: Continue sends the account and organises it. What is in the box is kept only in this
 * browser tab until then (no draft is saved anywhere, and the page says so).
 * Round K (9 Dec 2026): one framed writing box; Write | Speak is a segmented switch with Attach beside it, the box
 * itself has no inner border, and its footer says where the words are kept. "You might include" sits below.
 */
import { ArrowRight, Keyboard, Lock, Mic, Paperclip } from "lucide-react";
import { useTranslations } from "next-intl";
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { AttachmentInput, AttachmentTray } from "./attachment-tray";
import { MAX_FILES, type Rejection } from "./attachments";
import { EmergencyPanel } from "./emergency-panel";
import { MAX_ACCOUNT } from "./journey-model";
import { usePortal } from "./portal-provider";
import { BackButton, ErrorLine, PRIMARY_ACTION, StepActions, StepHeader } from "./portal-shell";
import { VoiceInput, type Listening } from "./voice-input";

export function TellStep({ canTakeOver }: { canTakeOver: boolean }) {
  const p = usePortal();
  const t = useTranslations("portal");
  const [mode, setMode] = useState<"write" | "speak">("write");
  const [listening, setListening] = useState<Listening>("off");
  const [interim, setInterim] = useState("");
  const recording = listening !== "off";
  const [rejected, setRejected] = useState<Rejection[]>([]);
  const [addedHeard, setAddedHeard] = useState(false);
  const boxRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const onListeningChange = useCallback((s: Listening) => setListening(s), []);
  const onInterim = useCallback((w: string) => setInterim(w), []);
  const syncOverlay = () => {
    if (overlayRef.current && boxRef.current) overlayRef.current.scrollTop = boxRef.current.scrollTop;
  };
  // While words arrive, keep the end of the box in view (the grey words are there).
  useLayoutEffect(() => {
    const box = boxRef.current;
    if (!box || listening !== "listening") return;
    box.scrollTop = box.scrollHeight;
    syncOverlay();
  }, [p.account, interim, listening]);
  const left = MAX_ACCOUNT - p.account.length;
  const changedSinceSent = p.sentAccount !== null && p.account.trim() !== p.sentAccount;

  useEffect(() => {
    if (mode === "write") boxRef.current?.focus({ preventScroll: true });
  }, [mode]);

  const seg = "inline-flex h-9 items-center justify-center gap-1.5 rounded-md px-3.5 text-sm font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-45";
  const segOn = "bg-surface text-ink shadow-[0_1px_2px_rgb(20_24_31/0.12)]";
  const segOff = "text-ink-2 hover:text-ink";
  const tool = "inline-flex h-9 items-center gap-1.5 rounded-lg px-3 text-sm font-medium transition-colors disabled:cursor-not-allowed disabled:opacity-45";
  const idle = "text-ink-2 hover:bg-surface-2 hover:text-ink";
  const on = "bg-brand-soft text-brand-deep";

  return (
    <div className="flex flex-col gap-6" data-testid="tell">
      <StepHeader title={t("tell.title")} lead={t("tell.lead")} />

      {p.emergency && <EmergencyPanel panel={p.emergency} />}

      <section
        className="flex flex-col overflow-hidden rounded-xl border border-line bg-surface transition-shadow focus-within:border-brand/50 focus-within:ring-2 focus-within:ring-brand/15"
        aria-label={t("tell.boxLabel")}
      >
        <div role="toolbar" aria-label={t("tell.waysLabel")} className="flex flex-wrap items-center justify-between gap-2 border-b border-line px-2.5 py-2.5 md:px-3">
          <div className="inline-grid grid-cols-2 gap-1 rounded-lg bg-surface-2 p-1">
            <button type="button" aria-pressed={mode === "write"} disabled={recording} onClick={() => setMode("write")} className={`${seg} ${mode === "write" ? segOn : segOff}`} data-testid="mode-write">
              <Keyboard className="size-4" aria-hidden /> {t("tell.write")}
            </button>
            <button type="button" aria-pressed={mode === "speak"} disabled={recording} onClick={() => setMode("speak")} className={`${seg} ${mode === "speak" ? segOn : segOff}`} data-testid="mode-speak">
              <Mic className="size-4" aria-hidden /> {t("tell.speak")}
            </button>
          </div>
          <button
            type="button"
            disabled={recording || p.files.length >= MAX_FILES}
            onClick={() => fileRef.current?.click()}
            className={`${tool} ${p.files.length ? on : idle}`}
            aria-label={p.files.length ? t("attach.buttonWithCount", { n: p.files.length }) : t("attach.button")}
            data-testid="attach"
          >
            <Paperclip className="size-4" aria-hidden /> {t("tell.attach")}
            {p.files.length > 0 && <span className="grid size-5 place-items-center rounded-full bg-brand text-[0.6875rem] font-semibold text-white">{p.files.length}</span>}
          </button>
          <AttachmentInput inputRef={fileRef} onRejected={setRejected} />
        </div>

        {mode === "speak" && (
          <div className="border-b border-line bg-paper/60 px-4 py-4 md:px-6">
            <VoiceInput
              canTakeOver={canTakeOver}
              onListeningChange={onListeningChange}
              onInterim={onInterim}
              onDone={() => {
                setAddedHeard(true);
                setMode("write");
              }}
            />
          </div>
        )}

        <div>
          <label htmlFor="account" className="sr-only">
            {t("tell.boxLabel")}
          </label>
          <div className="relative">
            <textarea
              id="account"
              ref={boxRef}
              value={p.account}
              onChange={(e) => {
                setAddedHeard(false);
                p.setAccount(e.target.value);
              }}
              onScroll={syncOverlay}
              readOnly={listening === "listening"}
              aria-readonly={listening === "listening" || undefined}
              maxLength={MAX_ACCOUNT}
              rows={12}
              placeholder={recording ? "" : t("tell.placeholder")}
              aria-describedby="account-hint"
              className={`block min-h-[17rem] w-full resize-y border-0 bg-surface px-4 py-4 text-[1.0625rem] leading-relaxed text-ink [scrollbar-gutter:stable] placeholder:text-ink-3 focus:outline-none md:px-5 ${listening === "listening" ? "bg-brand-soft/20" : ""}`}
              data-testid="account"
              data-listening={listening}
            />
            {interim && (
              // The words not yet confirmed, drawn exactly where the text ends (never part of the box's value).
              <div
                ref={overlayRef}
                aria-hidden
                className="pointer-events-none absolute inset-0 overflow-hidden whitespace-pre-wrap break-words px-4 py-4 text-[1.0625rem] leading-relaxed [scrollbar-gutter:stable] md:px-5"
                data-testid="interim"
              >
                <span className="invisible">{p.account}</span>
                <span className="text-ink-3">
                  {p.account && !/\s$/.test(p.account) ? " " : ""}
                  {interim}
                </span>
              </div>
            )}
          </div>
          <div className="flex flex-wrap items-start justify-between gap-2 border-t border-line bg-paper/60 px-4 py-2.5 text-xs text-ink-3 md:px-5">
            <p id="account-hint" className="flex max-w-xl gap-1.5 leading-relaxed">
              <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
              <span>
              {addedHeard ? <span className="font-medium text-ink-2" data-testid="heard-added">{t("tell.heardAdded")} </span> : null}
              {t("tell.keptHere")}
              </span>
            </p>
            <span className={`tabular-nums ${left < 200 ? "text-danger" : ""}`} aria-live="polite">
              {left < 500 ? t("tell.left", { n: left }) : null}
            </span>
          </div>
        </div>

        {(p.files.length > 0 || rejected.length > 0) && (
          <div className="border-t border-line px-4 py-3 md:px-5">
            <AttachmentTray rejected={rejected} onDismiss={() => setRejected([])} />
          </div>
        )}
      </section>

      <section className="rounded-xl bg-surface-2 px-5 py-4 text-body-sm text-ink-2" aria-labelledby="include-title" data-testid="might-include">
        <h2 id="include-title" className="font-semibold text-ink">
          {t("tell.helpTitle")}
        </h2>
        <ul className="mt-2 flex flex-col gap-1.5 leading-relaxed">
          {[t("tell.help1"), t("tell.help2"), t("tell.help3")].map((line) => (
            <li key={line} className="flex gap-2.5">
              <span aria-hidden className="mt-2 size-1.5 shrink-0 rounded-full bg-marigold" />
              {line}
            </li>
          ))}
        </ul>
      </section>

      {changedSinceSent && <p className="rounded-lg bg-warn-soft px-4 py-3 text-body-sm text-ink" data-testid="account-changed">{t("tell.changed")}</p>}
      {p.error && <ErrorLine text={t(`errors.${p.error}`)} />}

      <StepActions>
        <BackButton onClick={() => p.goTo("begin")} disabled={p.busy || recording} />
        <button type="button" onClick={() => void p.organise()} disabled={p.busy || recording || !p.account.trim()} className={PRIMARY_ACTION} data-testid="continue">
          {p.busy ? t("tell.sending") : t("tell.continue")} <ArrowRight className="size-4" aria-hidden />
        </button>
      </StepActions>
    </div>
  );
}
