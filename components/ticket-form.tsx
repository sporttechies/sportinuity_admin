"use client";

import { useState, type FormEvent } from "react";
import { eventsApi, type EventItem, type TicketType } from "@/lib/api";
import { Modal, ErrorNote } from "@/components/modal";

const input =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#007cc2] focus:ring-2 focus:ring-[#007cc2]/20";

/** Adds or edits a ticket type. Prices are typed in major units and stored in cents. */
export function TicketForm({
  eventId,
  currency,
  ticket,
  onClose,
  onSaved,
}: {
  eventId: string;
  currency: string;
  ticket?: TicketType;
  onClose: () => void;
  onSaved: (e: EventItem) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) || "").trim() || null;
    const body = {
      name: String(f.get("name") || "").trim(),
      description: text("description"),
      priceCents: Math.round(Number(String(f.get("price") || "0").replace(/,/g, "")) * 100),
      capacity: text("capacity"),
      maxPerOrder: Number(f.get("maxPerOrder") || 10),
      salesStart: text("salesStart"),
      salesEnd: text("salesEnd"),
      active: f.get("active") === "on",
    };
    setBusy(true);
    setError("");
    try {
      onSaved(ticket ? await eventsApi.updateTicket(ticket.id, body) : await eventsApi.addTicket(eventId, body));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the ticket type.");
      setBusy(false);
    }
  }

  return (
    <Modal title={ticket ? "Edit ticket type" : "Add ticket type"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">
          Name
          <input name="name" required minLength={2} maxLength={120} defaultValue={ticket?.name ?? ""} placeholder="General admission" className={input} />
        </label>
        <label className="block text-sm font-semibold">
          Description <span className="font-normal text-slate-400">(optional)</span>
          <input name="description" maxLength={500} defaultValue={ticket?.description ?? ""} className={input} />
        </label>
        <div className="grid grid-cols-3 gap-3">
          <label className="col-span-1 block text-sm font-semibold">
            Price ({currency})
            <input name="price" type="number" min={0} step="0.01" required defaultValue={ticket ? ticket.priceCents / 100 : ""} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Tickets
            <input name="capacity" type="number" min={1} defaultValue={ticket?.capacity ?? ""} placeholder="Unlimited" className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Max per order
            <input name="maxPerOrder" type="number" min={1} max={100} defaultValue={ticket?.maxPerOrder ?? 10} className={input} />
          </label>
        </div>
        <div className="grid grid-cols-2 gap-3">
          <label className="block text-sm font-semibold">
            Sales open
            <input name="salesStart" type="date" defaultValue={ticket?.salesStart ?? ""} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Sales close
            <input name="salesEnd" type="date" defaultValue={ticket?.salesEnd ?? ""} className={input} />
          </label>
        </div>
        <label className="flex items-center gap-2 text-sm font-semibold">
          <input type="checkbox" name="active" defaultChecked={ticket ? ticket.active : true} className="size-4 accent-[#007cc2]" />
          On sale
        </label>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Cancel</button>
          <button disabled={busy} className="rounded-xl bg-[#007cc2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006ba8] disabled:opacity-60">
            {busy ? "Saving…" : "Save ticket type"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
