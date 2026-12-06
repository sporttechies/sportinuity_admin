"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, Plus, Trash2 } from "lucide-react";
import { customApi, type CustomQuoteInput, type CustomRequest, type ItineraryKind } from "@/lib/api";
import { CUSTOMER_TYPE_LABELS, ITINERARY_KIND_LABELS, currencyOptions, formatDate, formatDateRange, formatDateTime, formatMoney } from "@/lib/constants";
import { ErrorNote, Modal } from "@/components/modal";
import { CustomStatusBadge } from "@/components/custom-status";

const input =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#007cc2] focus:ring-2 focus:ring-[#007cc2]/20";
const btn = "rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60";
const primary = "rounded-xl bg-[#007cc2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006ba8] disabled:opacity-60";
const KINDS = Object.keys(ITINERARY_KIND_LABELS) as ItineraryKind[];

const EVENT_LABELS: Record<string, string> = {
  created: "Request received", quote_saved: "Quote saved", quote_sent: "Quote sent to customer",
  accepted: "Accepted by customer", declined: "Declined by customer", closed: "Closed",
};

type Item = { day: string; kind: ItineraryKind; title: string; details: string; startTime: string };
type Form = {
  title: string; summary: string; price: string; single: string; currency: string;
  startDate: string; endDate: string; validUntil: string; inclusions: string; exclusions: string; items: Item[];
};

const plusDays = (n: number) => new Date(Date.now() + n * 86400000).toISOString().slice(0, 10);

function toForm(r: CustomRequest): Form {
  const q = r.quote;
  return {
    title: q?.title ?? `Custom trip to ${r.destination}`,
    summary: q?.summary ?? "",
    price: q?.pricePerTravellerCents ? String(q.pricePerTravellerCents / 100) : r.budgetCents ? String(r.budgetCents / 100) : "",
    single: q ? String(q.singleSupplementCents / 100) : "0",
    currency: r.currency,
    startDate: q?.startDate ?? r.startDate ?? "",
    endDate: q?.endDate ?? r.endDate ?? "",
    validUntil: q?.validUntil ?? plusDays(14),
    inclusions: (q?.inclusions ?? []).join("\n"),
    exclusions: q?.exclusions ?? "",
    items: (q?.items ?? []).map((i) => ({ day: String(i.day), kind: i.kind, title: i.title, details: i.details ?? "", startTime: i.startTime ?? "" })),
  };
}

export default function CustomRequestPage() {
  const { id } = useParams<{ id: string }>();
  const [r, setR] = useState<CustomRequest | null>(null);
  const [form, setForm] = useState<Form | null>(null);
  const [notes, setNotes] = useState("");
  const [error, setError] = useState("");
  const [saved, setSaved] = useState("");
  const [busy, setBusy] = useState(false);
  const [closing, setClosing] = useState(false);
  const [reason, setReason] = useState("");
  const [tell, setTell] = useState(true);

  const apply = useCallback((next: CustomRequest) => {
    setR(next);
    setForm(toForm(next));
    setNotes(next.managerNotes ?? "");
  }, []);

  useEffect(() => {
    customApi.get(id).then(apply).catch((err) => setError(err instanceof Error ? err.message : "Could not load the request."));
  }, [id, apply]);

  async function run(label: string, fn: () => Promise<CustomRequest>) {
    setBusy(true);
    setError("");
    setSaved("");
    try {
      apply(await fn());
      setSaved(label);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  function payload(f: Form): CustomQuoteInput | string {
    const price = Number(f.price);
    if (!f.title.trim()) return "Give the trip a title.";
    if (!(price > 0)) return "Enter the price per traveller.";
    if (!f.startDate || !f.endDate) return "Enter the trip's start and end dates.";
    if (!f.validUntil) return "Enter how long the quote is valid.";
    for (const [n, i] of f.items.entries()) {
      if (!i.title.trim()) return `Itinerary line ${n + 1} needs a title.`;
      if (!(Number(i.day) >= 1)) return `Itinerary line ${n + 1} needs a day number.`;
    }
    return {
      title: f.title.trim(), summary: f.summary.trim() || null, pricePerTraveller: price, singleSupplement: Number(f.single) || 0,
      currency: f.currency, startDate: f.startDate, endDate: f.endDate, validUntil: f.validUntil,
      inclusions: f.inclusions.split("\n").map((x) => x.trim()).filter(Boolean), exclusions: f.exclusions.trim() || null,
      items: f.items.map((i) => ({ day: Number(i.day), kind: i.kind, title: i.title.trim(), details: i.details.trim() || null, startTime: i.startTime || null })),
    };
  }

  const save = async () => {
    if (!form || !r) return;
    const body = payload(form);
    if (typeof body === "string") return setError(body);
    await run("Quote saved.", () => customApi.saveQuote(r.id, body));
  };

  const send = async () => {
    if (!form || !r) return;
    const body = payload(form);
    if (typeof body === "string") return setError(body);
    // Save the latest edits first so the customer never sees a stale draft.
    await run("Quote sent to the customer.", async () => {
      await customApi.saveQuote(r.id, body);
      return customApi.send(r.id);
    });
  };

  if (!r || !form) {
    return (
      <div className="space-y-4">
        <Link href="/travel/custom" className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-[#102331]"><ChevronLeft className="size-4" /> Custom requests</Link>
        {error ? <ErrorNote message={error} /> : <p className="text-sm text-slate-500" aria-busy="true">Loading…</p>}
      </div>
    );
  }

  const editable = r.status === "new" || r.status === "quoted";
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setForm((p) => (p ? { ...p, [k]: v } : p));
  const setItem = (n: number, patch: Partial<Item>) => set("items", form.items.map((x, i) => (i === n ? { ...x, ...patch } : x)));
  const addItem = () => set("items", [...form.items, { day: String(form.items.at(-1)?.day ?? 1), kind: "activity", title: "", details: "", startTime: "" }]);
  const total = Number(form.price) > 0 ? Number(form.price) * r.travellers : 0;

  return (
    <div className="space-y-6">
      <Link href="/travel/custom" className="inline-flex items-center gap-1 text-sm font-semibold text-slate-500 hover:text-[#102331]"><ChevronLeft className="size-4" /> Custom requests</Link>

      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold">{r.reference} · {r.destination}</h1>
          <p className="mt-1 text-sm text-slate-500">Received {formatDateTime(r.createdAt)}</p>
        </div>
        <div className="flex items-center gap-3">
          <CustomStatusBadge status={r.status} />
          {editable && <button className={btn} onClick={() => setClosing(true)}>Close request</button>}
        </div>
      </div>

      <ErrorNote message={error} />
      {saved && <p role="status" className="rounded-xl border border-green-200 bg-green-50 px-3.5 py-3 text-sm font-medium text-green-800">{saved}</p>}

      {r.status === "accepted" && (
        <div className="rounded-2xl border border-green-200 bg-green-50 p-4 text-sm">
          Accepted {r.acceptedAt ? formatDateTime(r.acceptedAt) : ""}.{" "}
          {r.bookingId ? (
            <Link href={`/travel/bookings/${r.bookingId}`} className="font-semibold text-[#007cc2] hover:underline">Open booking {r.bookingReference}</Link>
          ) : "The booking is being created."}
          {r.packageId && <span className="text-slate-600"> A private trip was created for it and is hidden from the public list.</span>}
        </div>
      )}
      {r.status === "declined" && <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">The customer declined{r.declineReason ? `: “${r.declineReason}”` : "."}</div>}
      {r.status === "closed" && <div className="rounded-2xl border border-slate-200 bg-white p-4 text-sm">Closed{r.closeReason ? `: ${r.closeReason}` : "."}</div>}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 text-sm lg:col-span-1">
          <h2 className="font-bold">What the customer asked for</h2>
          <dl className="space-y-2.5">
            <Row k="Customer">{r.organisation ? `${r.organisation} (${r.contactName})` : r.contactName} · {CUSTOMER_TYPE_LABELS[r.customerType]}</Row>
            <Row k="Email">{r.contactEmail ? <a className="text-[#007cc2] hover:underline" href={`mailto:${r.contactEmail}`}>{r.contactEmail}</a> : "—"}</Row>
            <Row k="Phone">{r.contactPhone || "—"}</Row>
            <Row k="Travellers">{r.travellers}</Row>
            <Row k="Dates">{r.startDate ? formatDateRange(r.startDate, r.endDate) : "Not given"}{r.flexibleDates ? " (flexible)" : ""}</Row>
            <Row k="Budget">{r.budgetCents ? `${formatMoney(r.budgetCents / 100, r.currency)} per person` : "Not given"}</Row>
            <Row k="Purpose">{r.purpose || "—"}</Row>
            <Row k="Wishes"><span className="whitespace-pre-line">{r.wishes || "—"}</span></Row>
          </dl>
          <label className="block pt-2 text-xs font-semibold uppercase tracking-wide text-slate-500">
            Internal notes
            <textarea className={input} rows={4} value={notes} onChange={(e) => setNotes(e.target.value)} maxLength={4000} />
          </label>
          <button className={btn} disabled={busy || notes === (r.managerNotes ?? "")} onClick={() => run("Notes saved.", () => customApi.saveNotes(r.id, notes.trim() || null))}>Save notes</button>
        </section>

        <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 lg:col-span-2">
          <div className="flex items-center justify-between">
            <h2 className="font-bold">Quote{r.quote?.version ? ` (version ${r.quote.version})` : ""}</h2>
            {r.quote?.sentAt && <span className="text-xs text-slate-500">Last sent {formatDateTime(r.quote.sentAt)}</span>}
          </div>
          <fieldset disabled={!editable || busy} className="space-y-4 disabled:opacity-80">
            <label className="block text-sm font-semibold">Trip title
              <input className={input} value={form.title} onChange={(e) => set("title", e.target.value)} maxLength={200} />
            </label>
            <label className="block text-sm font-semibold">Summary for the customer
              <textarea className={input} rows={3} value={form.summary} onChange={(e) => set("summary", e.target.value)} maxLength={2000} />
            </label>
            <div className="grid gap-4 sm:grid-cols-3">
              <label className="block text-sm font-semibold">Price per traveller
                <input className={input} type="number" min={0} step="0.01" value={form.price} onChange={(e) => set("price", e.target.value)} />
              </label>
              <label className="block text-sm font-semibold">Single room extra
                <input className={input} type="number" min={0} step="0.01" value={form.single} onChange={(e) => set("single", e.target.value)} />
              </label>
              <label className="block text-sm font-semibold">Currency
                <select className={input} value={form.currency} onChange={(e) => set("currency", e.target.value)}>
                  {currencyOptions().map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
                </select>
              </label>
              <label className="block text-sm font-semibold">Trip starts
                <input className={input} type="date" value={form.startDate} onChange={(e) => set("startDate", e.target.value)} />
              </label>
              <label className="block text-sm font-semibold">Trip ends
                <input className={input} type="date" value={form.endDate} min={form.startDate || undefined} onChange={(e) => set("endDate", e.target.value)} />
              </label>
              <label className="block text-sm font-semibold">Quote valid until
                <input className={input} type="date" value={form.validUntil} onChange={(e) => set("validUntil", e.target.value)} />
              </label>
            </div>
            {total > 0 && <p className="text-sm text-slate-600">Total for {r.travellers} traveller{r.travellers === 1 ? "" : "s"}: <strong>{formatMoney(total, form.currency)}</strong></p>}
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold">Included (one per line)
                <textarea className={input} rows={5} value={form.inclusions} onChange={(e) => set("inclusions", e.target.value)} />
              </label>
              <label className="block text-sm font-semibold">Not included
                <textarea className={input} rows={5} value={form.exclusions} onChange={(e) => set("exclusions", e.target.value)} maxLength={2000} />
              </label>
            </div>

            <div>
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold">Day-by-day itinerary</h3>
                <button type="button" onClick={addItem} className="inline-flex items-center gap-1 text-sm font-semibold text-[#007cc2] hover:underline"><Plus className="size-4" /> Add line</button>
              </div>
              {form.items.length === 0 && <p className="mt-2 text-sm text-slate-500">No lines yet. Add at least one before sending.</p>}
              <div className="mt-3 space-y-3">
                {form.items.map((i, n) => (
                  <div key={n} className="rounded-xl border border-slate-200 p-3">
                    <div className="grid gap-2 sm:grid-cols-[80px_130px_100px_1fr_auto] sm:items-end">
                      <label className="text-xs font-semibold text-slate-500">Day
                        <input className={input} type="number" min={1} max={60} value={i.day} onChange={(e) => setItem(n, { day: e.target.value })} />
                      </label>
                      <label className="text-xs font-semibold text-slate-500">Type
                        <select className={input} value={i.kind} onChange={(e) => setItem(n, { kind: e.target.value as ItineraryKind })}>
                          {KINDS.map((k) => <option key={k} value={k}>{ITINERARY_KIND_LABELS[k]}</option>)}
                        </select>
                      </label>
                      <label className="text-xs font-semibold text-slate-500">Time
                        <input className={input} type="time" value={i.startTime} onChange={(e) => setItem(n, { startTime: e.target.value })} />
                      </label>
                      <label className="text-xs font-semibold text-slate-500">Title
                        <input className={input} value={i.title} maxLength={200} onChange={(e) => setItem(n, { title: e.target.value })} />
                      </label>
                      <button type="button" aria-label={`Remove line ${n + 1}`} onClick={() => set("items", form.items.filter((_, x) => x !== n))} className="mb-1 rounded-lg p-2 text-slate-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="size-4" /></button>
                    </div>
                    <textarea className={input} rows={2} placeholder="Details (optional)" aria-label={`Details for line ${n + 1}`} value={i.details} maxLength={2000} onChange={(e) => setItem(n, { details: e.target.value })} />
                  </div>
                ))}
              </div>
            </div>
          </fieldset>

          {editable ? (
            <div className="flex flex-wrap gap-3 border-t border-slate-100 pt-4">
              <button className={btn} disabled={busy} onClick={save}>Save draft</button>
              <button className={primary} disabled={busy} onClick={send}>{r.status === "quoted" ? "Save and re-send to customer" : "Send to customer"}</button>
              {!r.contactEmail && <p className="self-center text-xs text-amber-700">No email on file. Call {r.contactPhone || "the customer"} and share the reference {r.reference}.</p>}
            </div>
          ) : (
            <p className="border-t border-slate-100 pt-4 text-sm text-slate-500">The quote is locked because this request is {r.status}.</p>
          )}
        </section>
      </div>

      <section className="rounded-2xl border border-slate-200 bg-white p-5">
        <h2 className="font-bold">History</h2>
        <ol className="mt-3 space-y-2 text-sm">
          {r.events.map((e) => (
            <li key={e.id} className="flex flex-wrap gap-x-3">
              <span className="w-40 shrink-0 text-slate-400">{formatDateTime(e.createdAt)}</span>
              <span className="font-medium">{EVENT_LABELS[e.action] ?? e.action}</span>
              {e.note && <span className="text-slate-500">{e.note}</span>}
              {e.actorName && <span className="text-slate-400">by {e.actorName}</span>}
            </li>
          ))}
        </ol>
      </section>

      {closing && (
        <Modal title="Close this request" onClose={() => setClosing(false)}>
          <div className="space-y-4 p-6">
            <label className="block text-sm font-semibold">Reason
              <textarea className={input} rows={3} value={reason} onChange={(e) => setReason(e.target.value)} maxLength={1000} />
            </label>
            {r.contactEmail && (
              <label className="flex items-center gap-2 text-sm font-medium">
                <input type="checkbox" className="size-4 accent-[#007cc2]" checked={tell} onChange={(e) => setTell(e.target.checked)} /> Email the customer that this request is closed
              </label>
            )}
            <div className="flex justify-end gap-3">
              <button className={btn} onClick={() => setClosing(false)}>Cancel</button>
              <button className={primary} disabled={busy} onClick={async () => { await run("Request closed.", () => customApi.close(r.id, reason.trim(), tell && !!r.contactEmail)); setClosing(false); }}>Close request</button>
            </div>
          </div>
        </Modal>
      )}
    </div>
  );
}

function Row({ k, children }: { k: string; children: React.ReactNode }) {
  return (
    <div>
      <dt className="text-xs font-semibold uppercase tracking-wide text-slate-500">{k}</dt>
      <dd>{children}</dd>
    </div>
  );
}
