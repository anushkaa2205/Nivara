"use client";

/**
 * The complaint a person registered on the Nivara portal (4 Dec 2026), on the staff case page. Shown
 * only for portal cases. Follows the transcript rule on the server (`GET …/complaint` needs
 * `case.transcript.read`): without the person's sharing consent a counsellor sees that a complaint
 * exists but cannot open it. Each field says where its value came from (their account, corrected by
 * them, added by them), so staff never mistake the AI-organised draft for something verified.
 * Contact details stay behind "Show contact details" (`GET …/identity`, audited, supervisors or the
 * assigned counsellor with sharing consent). Complainant accounts (9 Dec 2026): beside the details, when it is safe
 * to call and whether a message may be left, the person's other complaints, and, for supervisors, "Change phone
 * number" (the person cannot change it once a complaint is filed). C.6 (9 Dec 2026): the documents the person added,
 * under the complaint, each a download (`GET …/attachments/{id}`, same rule as the complaint, audited).
 */
import { Download, FileText, ImageIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { formatSize } from "@/components/portal/attachments";
import { useEffect, useState, type FormEvent } from "react";
import { normalisePhone } from "@/contracts/complaint";
import type { ComplaintField, StoredComplaint } from "@/contracts/complaint";

type Load = { state: "loading" } | { state: "none" } | { state: "noAccess" } | { state: "ok"; complaint: StoredComplaint };

export function ComplaintPanel({ caseId, isPortal }: { caseId: string; isPortal: boolean }) {
  const t = useTranslations("staff.complaint");
  const [load, setLoad] = useState<Load>({ state: "loading" });
  const [contact, setContact] = useState<Contact | "denied" | null>(null);

  useEffect(() => {
    if (!isPortal) return;
    let live = true;
    void fetch(`/api/v1/staff/cases/${caseId}/complaint`, { cache: "no-store" })
      .then(async (r) => {
        if (!live) return;
        if (r.status === 403) return setLoad({ state: "noAccess" });
        const body = r.ok ? ((await r.json()) as { complaint: StoredComplaint | null }) : null;
        setLoad(body?.complaint ? { state: "ok", complaint: body.complaint } : { state: "none" });
      })
      .catch(() => live && setLoad({ state: "none" }));
    return () => {
      live = false;
    };
  }, [caseId, isPortal]);

  if (!isPortal) return null;

  async function showContact() {
    const r = await fetch(`/api/v1/staff/cases/${caseId}/identity`, { cache: "no-store" }).catch(() => null);
    setContact(r?.ok ? ((await r.json()) as Contact) : "denied");
  }

  return (
    <div className="card card-pad flex flex-col gap-4" data-testid="complaint-panel">
      <div className="flex flex-col gap-1">
        <h2 className="section-title">{t("title")}</h2>
        <p className="text-sm text-ink-3">{t("lead")}</p>
      </div>
      {load.state === "loading" && <p className="text-sm text-ink-3">{t("loading")}</p>}
      {load.state === "none" && <p className="text-sm text-ink-3">{t("none")}</p>}
      {load.state === "noAccess" && <p className="text-sm text-ink-3" data-testid="complaint-no-access">{t("noAccess")}</p>}
      {load.state === "ok" && <ComplaintBody c={load.complaint} />}
      {load.state === "ok" && <Documents caseId={caseId} />}

      <div className="flex flex-col gap-2 border-t border-line pt-3">
        <h3 className="text-sm font-semibold text-ink">{t("contact")}</h3>
        {contact === null ? (
          <button type="button" className="btn btn-secondary btn-sm w-fit" onClick={() => void showContact()} data-testid="show-contact">
            {t("showContact")}
          </button>
        ) : contact === "denied" ? (
          <p className="text-sm text-ink-3">{t("contactNoAccess")}</p>
        ) : (
          <ContactDetails caseId={caseId} contact={contact} onChanged={(phone) => setContact({ ...contact, phone })} />
        )}
      </div>
    </div>
  );
}

interface Contact {
  fullName: string | null;
  phone: string | null;
  email: string | null;
  hasAccount?: boolean;
  safeToCall?: boolean | null;
  callTime?: string;
  leaveMessage?: boolean | null;
  otherCases?: { docketNumber: string; status: string }[];
  canChangePhone?: boolean;
}

/** The person's contact details, safe-contact preferences and other complaints (9 Dec 2026). */
function ContactDetails({ caseId, contact, onChanged }: { caseId: string; contact: Contact; onChanged: (phone: string) => void }) {
  const t = useTranslations("staff.complaint");
  const ts = useTranslations("track.status");
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const yesNo = (v: boolean | null | undefined) => (v === true ? t("yes") : v === false ? t("no") : t("notSaid"));

  async function changePhone(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const phone = String(f.get("phone") ?? "").trim();
    const reason = String(f.get("reason") ?? "").trim();
    if (!normalisePhone(phone)) return setError(t("phoneInvalid"));
    if (reason.length < 3) return setError(t("reasonNeeded"));
    setBusy(true);
    setError(null);
    const r = await fetch(`/api/v1/staff/cases/${caseId}/phone`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ phone, reason }) }).catch(() => null);
    setBusy(false);
    if (!r?.ok) return setError(t("phoneChangeFailed"));
    onChanged(normalisePhone(phone) ?? phone);
    setEditing(false);
  }

  return (
    <div className="flex flex-col gap-3">
      <dl className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-[9rem_1fr]" data-testid="contact-details">
        <dt className="text-ink-3">{t("name")}</dt>
        <dd className="text-ink">{contact.fullName ?? "—"}</dd>
        <dt className="text-ink-3">{t("phone")}</dt>
        <dd className="num text-ink">{contact.phone ?? "—"}</dd>
        <dt className="text-ink-3">{t("email")}</dt>
        <dd className="text-ink">{contact.email ?? "—"}</dd>
        {contact.hasAccount && (
          <>
            <dt className="text-ink-3">{t("safeToCall")}</dt>
            <dd className={contact.safeToCall === false ? "font-medium text-danger" : "text-ink"} data-testid="safe-to-call">
              {yesNo(contact.safeToCall)}
            </dd>
            <dt className="text-ink-3">{t("callTime")}</dt>
            <dd className="text-ink">{t(`callTimes.${contact.callTime ?? "ANY"}`)}</dd>
            <dt className="text-ink-3">{t("leaveMessage")}</dt>
            <dd className="text-ink">{yesNo(contact.leaveMessage)}</dd>
          </>
        )}
      </dl>
      {!!contact.otherCases?.length && (
        <div className="text-sm" data-testid="other-cases">
          <p className="font-medium text-ink">{t("otherCases", { count: contact.otherCases.length })}</p>
          <ul className="mt-1 flex flex-col gap-0.5">
            {contact.otherCases.map((c) => (
              <li key={c.docketNumber} className="num text-ink-2">
                {c.docketNumber} · {ts(c.status as "NEW")}
              </li>
            ))}
          </ul>
        </div>
      )}
      {contact.canChangePhone &&
        (editing ? (
          <form onSubmit={changePhone} className="flex flex-col gap-2 rounded-lg border border-line p-3" data-testid="change-phone-form">
            <label className="flex flex-col gap-1 text-sm">
              <span className="label">{t("newPhone")}</span>
              <input name="phone" type="tel" inputMode="tel" maxLength={20} required className="field" />
            </label>
            <label className="flex flex-col gap-1 text-sm">
              <span className="label">{t("phoneReason")}</span>
              <input name="reason" maxLength={300} required className="field" placeholder={t("phoneReasonHint")} />
            </label>
            {error && <p className="text-sm text-danger" role="alert">{error}</p>}
            <div className="flex gap-2">
              <button type="submit" disabled={busy} className="btn btn-primary btn-sm">
                {t("savePhone")}
              </button>
              <button type="button" className="btn btn-quiet btn-sm" onClick={() => setEditing(false)}>
                {t("cancel")}
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="btn btn-quiet btn-sm w-fit" onClick={() => setEditing(true)} data-testid="change-phone">
            {t("changePhone")}
          </button>
        ))}
    </div>
  );
}

interface Doc {
  id: string;
  name: string;
  mime: string;
  format: string;
  bytes: number;
  addedAt: string;
}

/** The person's documents (C.6). Loaded only after the complaint itself loaded, so the same permission applies. */
function Documents({ caseId }: { caseId: string }) {
  const t = useTranslations("staff.complaint.documents");
  const [docs, setDocs] = useState<Doc[] | "failed" | null>(null);
  useEffect(() => {
    let live = true;
    void fetch(`/api/v1/staff/cases/${caseId}/attachments`, { cache: "no-store" })
      .then(async (r) => live && setDocs(r.ok ? ((await r.json()) as { items: Doc[] }).items : "failed"))
      .catch(() => live && setDocs("failed"));
    return () => {
      live = false;
    };
  }, [caseId]);
  if (docs === null) return null;
  return (
    <div className="flex flex-col gap-2 border-t border-line pt-3" data-testid="complaint-documents">
      <h3 className="text-sm font-semibold text-ink">
        {t("title")}
        {Array.isArray(docs) && docs.length > 0 && <span className="ml-1.5 font-normal text-ink-3">({docs.length})</span>}
      </h3>
      {docs === "failed" ? (
        <p className="text-sm text-ink-3">{t("failed")}</p>
      ) : docs.length === 0 ? (
        <p className="text-sm text-ink-3">{t("none")}</p>
      ) : (
        <>
          <p className="text-xs text-ink-3">{t("lead")}</p>
          <ul className="flex flex-col gap-1.5">
            {docs.map((d) => {
              const Icon = d.mime === "application/pdf" ? FileText : ImageIcon;
              return (
                <li key={d.id} className="flex items-center gap-3 rounded-lg border border-line px-3 py-2" data-testid="complaint-document">
                  <Icon className="size-4 shrink-0 text-ink-3" aria-hidden />
                  <span className="flex min-w-0 flex-1 flex-col">
                    <span className="truncate text-sm text-ink" title={d.name}>
                      {d.name}
                    </span>
                    <span className="text-xs text-ink-3">
                      {d.format} · {formatSize(d.bytes)} · {new Date(d.addedAt).toLocaleString()}
                    </span>
                  </span>
                  <a href={`/api/v1/staff/cases/${caseId}/attachments/${d.id}`} download={d.name} className="btn btn-secondary btn-sm shrink-0" aria-label={`${t("download")}: ${d.name}`}>
                    <Download className="size-3.5" aria-hidden /> {t("download")}
                  </a>
                </li>
              );
            })}
          </ul>
        </>
      )}
    </div>
  );
}

function ComplaintBody({ c }: { c: StoredComplaint }) {
  const t = useTranslations("staff.complaint");
  const i = c.incident;
  const value = (k: ComplaintField): string => {
    switch (k) {
      case "when":
        return i.when.choice === "EXACT" ? (i.when.date ?? "") : i.when.choice === "APPROXIMATE" ? (i.when.text ?? "") : t(`when.${i.when.choice}`);
      case "where":
        return i.where.declined ? t("declined") : i.where.text;
      case "nature":
        return i.nature.categories.map((n) => t(`nature.${n}`)).join(", ");
      default:
        return i[k].text;
    }
  };
  const rows: ComplaintField[] = ["when", "where", "who", "nature", "evidence", "context"];
  return (
    <div className="flex flex-col gap-4">
      <p className="text-xs text-ink-3">{t("submitted", { date: new Date(c.submittedAt).toLocaleString() })}</p>
      <div>
        <h3 className="text-sm font-semibold text-ink">{t("description")}</h3>
        <p className="mt-1 whitespace-pre-wrap break-words rounded-lg bg-surface-2 px-3 py-2 text-sm leading-relaxed text-ink" data-testid="complaint-description">
          {c.description}
        </p>
      </div>
      <dl className="flex flex-col divide-y divide-line">
        {rows.map((k) => {
          const v = value(k);
          const source = i[k].source;
          return (
            <div key={k} className="grid gap-1 py-2 sm:grid-cols-[10rem_1fr_auto] sm:items-baseline sm:gap-3" data-testid={`complaint-${k}`}>
              <dt className="text-sm text-ink-3">{t(`fields.${k}`)}</dt>
              <dd className={`text-sm ${v ? "text-ink" : "text-ink-3"}`}>{v || t("notGiven")}</dd>
              <dd className="text-xs text-ink-3">{v ? t(`source.${source}`) : ""}</dd>
            </div>
          );
        })}
      </dl>
      <p className="text-xs leading-relaxed text-ink-3">{c.organised ? t("draftNote") : t("notOrganised")}</p>
      {c.attachmentsNotSubmitted > 0 && <p className="rounded-lg bg-warn-soft px-3 py-2 text-xs text-ink-2">{t("files", { n: c.attachmentsNotSubmitted })}</p>}
    </div>
  );
}
