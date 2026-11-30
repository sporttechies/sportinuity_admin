"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ChevronLeft, Copy, ExternalLink, Pencil, Plus, Trash2 } from "lucide-react";
import { eventsApi, type EventItem, type TicketType } from "@/lib/api";
import {
  EVENT_CATEGORY_LABELS, EVENT_SERVICE_LABELS, EVENT_STATUS_LABELS, countryName, formatDate, formatDateRange, formatMoney,
} from "@/lib/constants";
import { ErrorNote, Modal } from "@/components/modal";
import { EventForm } from "@/components/event-form";
import { TicketForm } from "@/components/ticket-form";
import { EventTripsForm } from "@/components/event-trips-form";
import { EventStatusBadge } from "@/components/event-status";
import { OrderForm } from "@/components/order-form";
import { TripStatusBadge } from "@/components/trip-status";

type Action = { to: "draft" | "published" | "cancelled" | "archived"; label: string; primary?: boolean };
const ACTIONS: Record<EventItem["status"], Action[]> = {
  draft: [{ to: "published", label: "Publish", primary: true }, { to: "archived", label: "Archive" }],
  pending_review: [{ to: "published", label: "Approve and publish", primary: true }, { to: "draft", label: "Send back" }, { to: "archived", label: "Archive" }],
  published: [{ to: "cancelled", label: "Cancel event" }, { to: "draft", label: "Unpublish" }, { to: "archived", label: "Archive" }],
  cancelled: [{ to: "published", label: "Reinstate", primary: true }, { to: "archived", label: "Archive" }],
  archived: [{ to: "draft", label: "Restore" }],
};

export default function EventPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [ev, setEv] = useState<EventItem | null>(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [editing, setEditing] = useState(false);
  const [trips, setTrips] = useState(false);
  const [ticketForm, setTicketForm] = useState<{ ticket?: TicketType } | null>(null);
  const [sendBack, setSendBack] = useState(false);
  const [ordering, setOrdering] = useState(false);

  const load = useCallback(async () => {
    try {
      setEv(await eventsApi.get(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the event.");
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      await fn();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  if (!ev) {
    return (
      <div className="space-y-4">
        <Link href="/events" className="inline-flex items-center gap-1 text-sm font-semibold text-[#007cc2]"><ChevronLeft className="size-4" />Events</Link>
        {error ? <ErrorNote message={error} /> : <p className="text-sm text-slate-500" aria-busy="true">Loading…</p>}
      </div>
    );
  }

  const canDelete = ev.status === "draft" || ev.status === "archived";
  const money = (c: number) => (c === 0 ? "Free" : formatMoney(c / 100, ev.currency));

  return (
    <div className="space-y-6">
      <Link href="/events" className="inline-flex items-center gap-1 text-sm font-semibold text-[#007cc2]"><ChevronLeft className="size-4" />Events</Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold">{ev.title}</h1>
            <EventStatusBadge status={ev.status} />
          </div>
          <p className="mt-1 text-sm text-slate-500">
            {EVENT_CATEGORY_LABELS[ev.category]}{ev.sport ? ` · ${ev.sport}` : ""} · {ev.venue ? `${ev.venue}, ` : ""}{ev.city}{ev.country ? `, ${countryName(ev.country)}` : ""} · {formatDateRange(ev.startDate, ev.endDate)}{ev.startTime ? ` at ${ev.startTime}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {ev.status === "published" && (
            <button disabled={busy} onClick={() => setOrdering(true)} className="rounded-xl bg-[#d0ee27] px-4 py-2.5 text-sm font-bold text-[#102331] hover:bg-[#c2e013]">New order</button>
          )}
          {ACTIONS[ev.status].map((a) => (
            <button
              key={a.to + a.label}
              disabled={busy}
              onClick={() => {
                if (ev.status === "pending_review" && a.to === "draft") return setSendBack(true);
                if (a.to === "cancelled" && !window.confirm("Cancel this event? It will show as cancelled to visitors.")) return;
                run(async () => { setEv(await eventsApi.setStatus(ev.id, a.to)); setNotice(`Event is now ${EVENT_STATUS_LABELS[a.to === "draft" ? "draft" : a.to].toLowerCase()}.`); });
              }}
              className={`rounded-xl px-4 py-2.5 text-sm font-semibold disabled:opacity-60 ${a.primary ? "bg-[#007cc2] text-white hover:bg-[#006ba8]" : "border border-slate-200 hover:bg-slate-50"}`}
            >
              {a.label}
            </button>
          ))}
          <button disabled={busy} onClick={() => setEditing(true)} className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"><Pencil className="size-4" />Edit</button>
          <button
            disabled={busy}
            onClick={() => run(async () => { const copy = await eventsApi.duplicate(ev.id); router.push(`/events/${copy.id}`); })}
            className="inline-flex items-center gap-2 rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50"
          ><Copy className="size-4" />Duplicate</button>
          {canDelete && (
            <button
              disabled={busy}
              onClick={() => {
                if (!window.confirm("Delete this event and its ticket types? This can't be undone.")) return;
                run(async () => { await eventsApi.remove(ev.id); router.push("/events"); });
              }}
              className="inline-flex items-center gap-2 rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50"
            ><Trash2 className="size-4" />Delete</button>
          )}
        </div>
      </header>

      <ErrorNote message={error} />
      {notice && <p role="status" className="rounded-xl border border-[#d6ecdf] bg-[#eaf5ee] px-3.5 py-3 text-sm font-medium text-[#1c673e]">{notice}</p>}
      {ev.status === "pending_review" && (
        <p className="rounded-xl border border-[#f1dba0] bg-[#fff8e6] px-3.5 py-3 text-sm text-[#7a5200]">
          <strong>Submitted by {ev.organiserName ?? "an organiser"}{ev.organiserEmail ? ` (${ev.organiserEmail})` : ""} for review.</strong> Check the details and tickets, then approve it or send it back with a note.
        </p>
      )}
      {ev.reviewNote && ev.status === "draft" && (
        <p className="rounded-xl border border-[#f1dba0] bg-[#fff8e6] px-3.5 py-3 text-sm text-[#7a5200]"><strong>Sent back with a note:</strong> {ev.reviewNote}</p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-5 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Tickets{ev.ticketsSold > 0 && <span className="font-normal text-slate-400"> · {ev.ticketsSold} sold · <Link href={`/events/orders?event=${ev.id}`} className="font-semibold text-[#007cc2] hover:underline">View orders</Link></span>}</h2>
              <button onClick={() => setTicketForm({})} className="inline-flex items-center gap-1.5 rounded-lg bg-[#e8f4fb] px-3 py-1.5 text-sm font-semibold text-[#007cc2] hover:bg-[#d7ecf8]"><Plus className="size-4" />Add ticket type</button>
            </div>
            {(ev.tickets ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">No ticket types yet. Without any, the event is shown as information only.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                {ev.tickets!.map((t) => (
                  <li key={t.id} className="flex items-start gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <p className="text-sm font-semibold">
                        {t.name}
                        {!t.active && <span className="ml-2 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-500">Off sale</span>}
                      </p>
                      {t.description && <p className="text-sm text-slate-500">{t.description}</p>}
                      <p className="mt-0.5 text-xs text-slate-500">
                        {t.capacity ? `${t.sold} of ${t.capacity} sold` : `${t.sold} sold · unlimited`} · up to {t.maxPerOrder} per order
                        {t.salesStart || t.salesEnd ? ` · on sale ${t.salesStart ? formatDate(t.salesStart) : "now"} to ${t.salesEnd ? formatDate(t.salesEnd) : "the event"}` : ""}
                      </p>
                    </div>
                    <span className="shrink-0 text-sm font-bold">{money(t.priceCents)}</span>
                    <button aria-label={`Edit ${t.name}`} onClick={() => setTicketForm({ ticket: t })} className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-50 hover:text-[#007cc2]"><Pencil className="size-4" /></button>
                    <button
                      aria-label={`Remove ${t.name}`}
                      disabled={busy}
                      onClick={() => {
                        if (!window.confirm(`Remove the "${t.name}" ticket type?`)) return;
                        run(async () => setEv(await eventsApi.removeTicket(t.id)));
                      }}
                      className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600"
                    ><Trash2 className="size-4" /></button>
                  </li>
                ))}
              </ul>
            )}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <div className="mb-4 flex items-center justify-between">
              <h2 className="font-bold">Linked trips</h2>
              <button onClick={() => setTrips(true)} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007cc2] hover:underline"><Pencil className="size-4" />Choose trips</button>
            </div>
            {(ev.trips ?? []).length === 0 ? (
              <p className="text-sm text-slate-500">No trips linked. Link a Sports Travel package so visitors can book travel with their tickets.</p>
            ) : (
              <ul className="divide-y divide-slate-100 rounded-xl border border-slate-100">
                {ev.trips!.map((t) => (
                  <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                    <div className="min-w-0 flex-1">
                      <Link href={`/travel/${t.id}`} className="text-sm font-semibold text-[#007cc2] hover:underline">{t.title}</Link>
                      <p className="text-xs text-slate-500">{formatDateRange(t.startDate, t.endDate)} · {formatMoney(t.priceCents / 100, t.currency)} per person</p>
                    </div>
                    <TripStatusBadge status={t.status} />
                  </li>
                ))}
              </ul>
            )}
          </div>
        </section>

        <aside className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <h2 className="mb-2 font-bold">About</h2>
            <p className="text-slate-600">{ev.summary || <span className="text-slate-400">No summary yet (needed to publish).</span>}</p>
            {ev.description && <p className="mt-3 whitespace-pre-line text-slate-600">{ev.description}</p>}
            {ev.websiteUrl && (
              <a href={ev.websiteUrl} target="_blank" rel="noreferrer" className="mt-3 inline-flex items-center gap-1.5 font-semibold text-[#007cc2] hover:underline">
                Event website <ExternalLink className="size-3.5" />
              </a>
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <h2 className="mb-3 font-bold">Organiser</h2>
            {ev.organiserName || ev.organiserEmail ? (
              <>
                <p className="font-semibold">{ev.organiserName ?? "—"}</p>
                {ev.organiserEmail && <a href={`mailto:${ev.organiserEmail}`} className="text-[#007cc2] hover:underline">{ev.organiserEmail}</a>}
              </>
            ) : (
              <p className="text-slate-400">Not recorded.</p>
            )}
          </div>
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <h2 className="mb-2 font-bold">Shown with this event</h2>
            {ev.services.length ? (
              <div className="flex flex-wrap gap-2">
                {ev.services.map((s) => <span key={s} className="rounded-full bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-600">{EVENT_SERVICE_LABELS[s]}</span>)}
              </div>
            ) : (
              <p className="text-slate-400">No related services selected.</p>
            )}
            {ev.featured && <p className="mt-3 text-xs font-semibold text-[#17633e]">Featured on the marketplace</p>}
          </div>
        </aside>
      </div>

      {ordering && <OrderForm event={ev} onClose={() => setOrdering(false)} onSaved={(o) => router.push(`/events/orders/${o.id}`)} />}
      {editing && <EventForm event={ev} onClose={() => setEditing(false)} onSaved={(e) => { setEv(e); setEditing(false); }} />}
      {trips && <EventTripsForm event={ev} onClose={() => setTrips(false)} onSaved={(e) => { setEv(e); setTrips(false); }} />}
      {ticketForm && <TicketForm eventId={ev.id} currency={ev.currency} ticket={ticketForm.ticket} onClose={() => setTicketForm(null)} onSaved={(e) => { setEv(e); setTicketForm(null); }} />}
      {sendBack && (
        <SendBackDialog
          onClose={() => setSendBack(false)}
          onSend={(note) => { setSendBack(false); run(async () => { setEv(await eventsApi.setStatus(ev.id, "draft", note)); setNotice("Sent back to draft with your note."); }); }}
        />
      )}
    </div>
  );
}

function SendBackDialog({ onClose, onSend }: { onClose: () => void; onSend: (note: string) => void }) {
  const [note, setNote] = useState("");
  return (
    <Modal title="Send back for changes" onClose={onClose}>
      <form onSubmit={(e) => { e.preventDefault(); onSend(note.trim()); }} className="space-y-4">
        <label className="block text-sm font-semibold">
          What needs to change?
          <textarea required rows={3} maxLength={1000} value={note} onChange={(e) => setNote(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#007cc2] focus:ring-2 focus:ring-[#007cc2]/20" />
        </label>
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Back</button>
          <button className="rounded-xl bg-[#007cc2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006ba8]">Send back</button>
        </div>
      </form>
    </Modal>
  );
}
