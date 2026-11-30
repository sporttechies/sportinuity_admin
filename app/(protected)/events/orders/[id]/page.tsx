"use client";

import { useCallback, useEffect, useState, type FormEvent } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ChevronLeft, FileText, Pencil, Ticket } from "lucide-react";
import { ordersApi, type EventOrder } from "@/lib/api";
import { formatDate, formatDateTime, formatMoney } from "@/lib/constants";
import { Modal, ErrorNote } from "@/components/modal";
import { BookingInvoiceBadge } from "@/components/booking-status";
import { OrderStatusBadge } from "@/components/order-status";

const input =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#007cc2] focus:ring-2 focus:ring-[#007cc2]/20";
const btn = "rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60";
const primary = "rounded-xl bg-[#007cc2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006ba8] disabled:opacity-60";

const EVENT_LABELS: Record<string, string> = {
  created: "Order created", confirmed: "Confirmed", cancelled: "Cancelled", invoice_issued: "Invoice issued",
  invoice_paid: "Marked paid", invoice_unpaid: "Marked unpaid", invoice_voided: "Invoice voided",
};

type Dialog = null | "contact" | "cancel" | "invoice";

export default function OrderPage() {
  const { id } = useParams<{ id: string }>();
  const [o, setO] = useState<EventOrder | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [dialog, setDialog] = useState<Dialog>(null);

  const load = useCallback(async () => {
    try {
      setO(await ordersApi.get(id));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not load the order.");
    }
  }, [id]);
  useEffect(() => {
    load();
  }, [load]);

  async function run(fn: () => Promise<EventOrder | void>) {
    setBusy(true);
    setError("");
    try {
      const next = await fn();
      if (next) setO(next);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  async function openPdf(get: () => Promise<Blob>) {
    const tab = window.open("", "_blank");
    try {
      const url = URL.createObjectURL(await get());
      if (tab) tab.location.href = url;
      else window.location.href = url;
      setTimeout(() => URL.revokeObjectURL(url), 60_000);
    } catch (e) {
      tab?.close();
      setError(e instanceof Error ? e.message : "Could not open the file.");
    }
  }

  if (!o) {
    return (
      <div className="space-y-4">
        <Link href="/events/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-[#007cc2]"><ChevronLeft className="size-4" />Orders</Link>
        {error ? <ErrorNote message={error} /> : <p className="text-sm text-slate-500" aria-busy="true">Loading…</p>}
      </div>
    );
  }

  const open = o.status !== "cancelled";
  const free = o.totalCents === 0;
  const money = (c: number) => (c === 0 ? "Free" : formatMoney(c / 100, o.currency));
  const used = (o.tickets ?? []).filter((t) => t.checkedInAt).length;

  return (
    <div className="space-y-6">
      <Link href="/events/orders" className="inline-flex items-center gap-1 text-sm font-semibold text-[#007cc2]"><ChevronLeft className="size-4" />Orders</Link>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-bold">{o.reference}</h1>
            <OrderStatusBadge status={o.status} />
            {!free && <BookingInvoiceBadge status={o.invoice?.status} />}
          </div>
          <p className="mt-1 text-sm text-slate-500">
            <Link href={`/events/${o.eventId}`} className="font-semibold text-[#007cc2] hover:underline">{o.event.title}</Link>
            {" · "}{o.event.venue ? `${o.event.venue}, ` : ""}{o.event.city} · {formatDate(o.event.startDate)}{o.event.startTime ? ` at ${o.event.startTime}` : ""}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {o.status === "pending" && <button disabled={busy} onClick={() => run(() => ordersApi.setStatus(o.id, "confirmed"))} className={o.invoice ? btn : primary}>Confirm without payment</button>}
          {open && !free && !o.invoice && <button disabled={busy} onClick={() => setDialog("invoice")} className={primary}>Issue invoice</button>}
          {o.status === "confirmed" && <button onClick={() => openPdf(() => ordersApi.ticketsPdf(o.id))} className={btn}>View tickets PDF</button>}
          {open && <button disabled={busy} onClick={() => setDialog("cancel")} className="rounded-xl border border-red-200 px-4 py-2.5 text-sm font-semibold text-red-600 hover:bg-red-50">Cancel order</button>}
        </div>
      </header>

      <ErrorNote message={error} />
      {o.status === "pending" && (
        <p className="rounded-xl border border-[#f1dba0] bg-[#fff8e6] px-3.5 py-3 text-sm text-[#7a5200]">
          Tickets are held but not released. They&apos;re emailed to the buyer once you mark the invoice paid or confirm the order.
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <section className="space-y-5 lg:col-span-2">
          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 font-bold">Tickets <span className="font-normal text-slate-400">· {o.ticketCount}{o.status === "confirmed" ? ` · ${used} used` : ""}</span></h2>
            <ul className="divide-y divide-slate-100">
              {(o.items ?? []).map((i) => (
                <li key={i.id} className="flex items-center justify-between py-2.5 text-sm">
                  <span className="font-medium">{i.quantity} × {i.name}</span>
                  <span className="text-slate-600">{money(i.quantity * i.unitPriceCents)}</span>
                </li>
              ))}
              <li className="flex items-center justify-between pt-3 text-base font-bold"><span>Total</span><span>{money(o.totalCents)}</span></li>
            </ul>
          </div>

          {o.status === "confirmed" && (
            <div className="rounded-2xl border border-slate-200 bg-white p-5">
              <h2 className="mb-3 flex items-center gap-2 font-bold"><Ticket className="size-4" />Entry codes</h2>
              <ul className="grid gap-2 sm:grid-cols-2">
                {(o.tickets ?? []).map((t) => (
                  <li key={t.id} className="flex items-center justify-between rounded-xl border border-slate-100 px-3.5 py-2.5 text-sm">
                    <span><span className="font-mono font-semibold tracking-wide">{t.displayCode}</span><span className="block text-xs text-slate-500">{t.ticketName}</span></span>
                    {t.checkedInAt ? (
                      <span className="text-right text-xs font-semibold text-[#1c673e]">Used<span className="block font-normal text-slate-400">{formatDateTime(t.checkedInAt)}</span></span>
                    ) : (
                      <span className="text-xs text-slate-400">Unused</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          )}

          <div className="rounded-2xl border border-slate-200 bg-white p-5">
            <h2 className="mb-3 font-bold">History</h2>
            <ol className="space-y-3">
              {[...(o.events ?? [])].reverse().map((e) => (
                <li key={e.id} className="text-sm">
                  <p className="font-semibold">{EVENT_LABELS[e.action] ?? e.action}</p>
                  {e.note && <p className="text-slate-500">{e.note}</p>}
                  <p className="text-xs text-slate-400">{formatDateTime(e.createdAt)}{e.actorName ? ` · ${e.actorName}` : ""}</p>
                </li>
              ))}
            </ol>
          </div>
        </section>

        <aside className="space-y-5">
          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <div className="mb-3 flex items-center justify-between">
              <h2 className="font-bold">Buyer</h2>
              <button onClick={() => setDialog("contact")} className="inline-flex items-center gap-1.5 text-sm font-semibold text-[#007cc2] hover:underline"><Pencil className="size-4" />Edit</button>
            </div>
            <p className="font-semibold">{o.organisation || o.contactName}</p>
            {o.organisation && <p className="text-slate-500">{o.contactName}</p>}
            {o.contactEmail && <p className="mt-2"><a className="text-[#007cc2] hover:underline" href={`mailto:${o.contactEmail}`}>{o.contactEmail}</a></p>}
            {o.contactPhone && <p><a className="text-[#007cc2] hover:underline" href={`tel:${o.contactPhone}`}>{o.contactPhone}</a></p>}
            {o.notes && <p className="mt-3 whitespace-pre-line text-slate-600"><span className="font-semibold">Buyer notes: </span>{o.notes}</p>}
            {o.managerNotes && <p className="mt-2 whitespace-pre-line text-slate-600"><span className="font-semibold">Internal: </span>{o.managerNotes}</p>}
            {o.cancelReason && <p className="mt-2 text-slate-600"><span className="font-semibold">Cancelled: </span>{o.cancelReason}</p>}
          </div>

          <div className="rounded-2xl border border-slate-200 bg-white p-5 text-sm">
            <h2 className="mb-3 font-bold">Invoice</h2>
            {free ? (
              <p className="text-slate-500">Free tickets, so no invoice is needed.</p>
            ) : !o.invoice ? (
              <p className="text-slate-500">{open ? "Not invoiced yet. The buyer pays by bank transfer once it's issued." : "No invoice was issued."}</p>
            ) : (
              <div className="space-y-2">
                <div className="flex items-center justify-between"><span className="font-semibold">{o.invoice.number}</span><BookingInvoiceBadge status={o.invoice.status} /></div>
                <p className="text-slate-500">Issued {formatDate(o.invoice.issuedAt)}{o.invoice.dueDate ? ` · due ${formatDate(o.invoice.dueDate)}` : ""}</p>
                {o.invoice.paidAt && <p className="text-slate-500">Paid {formatDate(o.invoice.paidAt)}</p>}
                <div className="flex flex-wrap gap-2 pt-1">
                  <button onClick={() => openPdf(() => ordersApi.invoicePdf(o.id))} className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50"><FileText className="size-4" />View PDF</button>
                  {o.invoice.status === "issued" && <button disabled={busy} onClick={() => run(() => ordersApi.markPaid(o.id, true))} className="rounded-xl bg-[#17633e] px-3 py-2 text-sm font-semibold text-white hover:bg-[#124f31] disabled:opacity-60">Mark paid</button>}
                  {o.invoice.status === "paid" && <button disabled={busy} onClick={() => run(() => ordersApi.markPaid(o.id, false))} className="rounded-xl border border-slate-200 px-3 py-2 text-sm font-semibold hover:bg-slate-50 disabled:opacity-60">Mark unpaid</button>}
                </div>
                {o.invoice.status === "issued" && o.status === "pending" && <p className="text-xs text-slate-500">Marking it paid confirms the order and emails the tickets.</p>}
              </div>
            )}
          </div>
        </aside>
      </div>

      {dialog === "contact" && <ContactDialog o={o} onClose={() => setDialog(null)} onSaved={(x) => { setO(x); setDialog(null); }} />}
      {dialog === "cancel" && <CancelDialog o={o} onClose={() => setDialog(null)} onSaved={(x) => { setO(x); setDialog(null); }} />}
      {dialog === "invoice" && <InvoiceDialog o={o} onClose={() => setDialog(null)} onSaved={(x) => { setO(x); setDialog(null); }} />}
    </div>
  );
}

type DialogProps = { o: EventOrder; onClose: () => void; onSaved: (o: EventOrder) => void };

function useSubmit(action: () => Promise<EventOrder>, onSaved: (o: EventOrder) => void) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e?: FormEvent) {
    e?.preventDefault();
    setBusy(true);
    setError("");
    try {
      onSaved(await action());
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }
  return { error, busy, submit };
}

function Footer({ busy, label, onClose, danger }: { busy: boolean; label: string; onClose: () => void; danger?: boolean }) {
  return (
    <div className="flex justify-end gap-3">
      <button type="button" onClick={onClose} className={btn}>Back</button>
      <button disabled={busy} className={danger ? "rounded-xl bg-red-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-700 disabled:opacity-60" : primary}>{busy ? "Saving…" : label}</button>
    </div>
  );
}

function ContactDialog({ o, onClose, onSaved }: DialogProps) {
  const [form, setForm] = useState<HTMLFormElement | null>(null);
  const { error, busy, submit } = useSubmit(() => {
    const f = new FormData(form!);
    const text = (k: string) => String(f.get(k) || "").trim() || null;
    return ordersApi.update(o.id, {
      contactName: String(f.get("name") || "").trim(),
      contactEmail: text("email"),
      contactPhone: text("phone"),
      organisation: text("organisation"),
      notes: text("notes"),
      managerNotes: text("managerNotes"),
    });
  }, onSaved);
  return (
    <Modal title="Edit buyer" onClose={onClose}>
      <form ref={setForm} onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">Name<input name="name" required minLength={2} maxLength={120} defaultValue={o.contactName} className={input} /></label>
        <label className="block text-sm font-semibold">Organisation<input name="organisation" maxLength={160} defaultValue={o.organisation ?? ""} className={input} /></label>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-semibold">Email<input name="email" type="email" maxLength={200} defaultValue={o.contactEmail ?? ""} className={input} /></label>
          <label className="block text-sm font-semibold">Phone<input name="phone" maxLength={40} defaultValue={o.contactPhone ?? ""} className={input} /></label>
        </div>
        <label className="block text-sm font-semibold">Buyer notes<textarea name="notes" rows={2} maxLength={2000} defaultValue={o.notes ?? ""} className={input} /></label>
        <label className="block text-sm font-semibold">Internal notes<textarea name="managerNotes" rows={2} maxLength={2000} defaultValue={o.managerNotes ?? ""} placeholder="Not shown to the buyer" className={input} /></label>
        <ErrorNote message={error} />
        <Footer busy={busy} label="Save" onClose={onClose} />
      </form>
    </Modal>
  );
}

function CancelDialog({ o, onClose, onSaved }: DialogProps) {
  const [reason, setReason] = useState("");
  const { error, busy, submit } = useSubmit(() => ordersApi.setStatus(o.id, "cancelled", reason.trim()), onSaved);
  return (
    <Modal title="Cancel this order?" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          {o.ticketCount} ticket{o.ticketCount === 1 ? "" : "s"} will be released and stop working.{o.invoice && o.invoice.status === "issued" && " The unpaid invoice will be voided."} The buyer is emailed. This can&apos;t be undone.
        </p>
        <label className="block text-sm font-semibold">Reason <span className="font-normal text-slate-400">(optional)</span>
          <textarea rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} className={input} />
        </label>
        <ErrorNote message={error} />
        <Footer busy={busy} label="Cancel order" onClose={onClose} danger />
      </form>
    </Modal>
  );
}

function InvoiceDialog({ o, onClose, onSaved }: DialogProps) {
  const [due, setDue] = useState("");
  const { error, busy, submit } = useSubmit(() => ordersApi.issueInvoice(o.id, due), onSaved);
  return (
    <Modal title="Issue invoice" onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="text-sm text-slate-600">
          Invoice {formatMoney(o.totalCents / 100, o.currency)} for {o.organisation || o.contactName}. It is emailed to the buyer as a PDF.
        </p>
        <label className="block text-sm font-semibold">Due date <span className="font-normal text-slate-400">(leave empty for your default payment terms)</span>
          <input type="date" value={due} onChange={(e) => setDue(e.target.value)} className={input} />
        </label>
        <ErrorNote message={error} />
        <Footer busy={busy} label="Issue invoice" onClose={onClose} />
      </form>
    </Modal>
  );
}
