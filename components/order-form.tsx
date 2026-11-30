"use client";

import { useState, type FormEvent } from "react";
import { ordersApi, type EventItem, type EventOrder } from "@/lib/api";
import { formatMoney } from "@/lib/constants";
import { Modal, ErrorNote } from "@/components/modal";

const input =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#007cc2] focus:ring-2 focus:ring-[#007cc2]/20";

/** Records a ticket order for a customer on a published event. */
export function OrderForm({ event, onClose, onSaved }: { event: EventItem; onClose: () => void; onSaved: (o: EventOrder) => void }) {
  const tickets = (event.tickets ?? []).filter((t) => t.active);
  const [qty, setQty] = useState<Record<string, number>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const total = tickets.reduce((n, t) => n + (qty[t.id] ?? 0) * t.priceCents, 0);
  const count = tickets.reduce((n, t) => n + (qty[t.id] ?? 0), 0);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) || "").trim() || null;
    const items = tickets.filter((t) => (qty[t.id] ?? 0) > 0).map((t) => ({ ticketTypeId: t.id, quantity: qty[t.id] }));
    if (items.length === 0) return setError("Choose at least one ticket.");
    setBusy(true);
    setError("");
    try {
      onSaved(
        await ordersApi.create(event.id, {
          contactName: String(f.get("name") || "").trim(),
          contactEmail: text("email"),
          contactPhone: text("phone"),
          organisation: text("organisation"),
          notes: text("notes"),
          items,
        }),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the order.");
      setBusy(false);
    }
  }

  return (
    <Modal title={`Tickets: ${event.title}`} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        {tickets.length === 0 ? (
          <p className="text-sm text-slate-500">This event has no ticket types on sale. Add one first.</p>
        ) : (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200">
            {tickets.map((t) => {
              const left = t.capacity == null ? null : Math.max(t.capacity - t.sold, 0);
              return (
                <li key={t.id} className="flex items-center gap-3 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold">{t.name}</p>
                    <p className="text-xs text-slate-500">
                      {t.priceCents === 0 ? "Free" : formatMoney(t.priceCents / 100, event.currency)}
                      {left !== null && ` · ${left === 0 ? "sold out" : `${left} left`}`}
                    </p>
                  </div>
                  <input
                    type="number"
                    min={0}
                    max={100}
                    aria-label={`${t.name} quantity`}
                    value={qty[t.id] ?? 0}
                    disabled={left === 0}
                    onChange={(e) => setQty({ ...qty, [t.id]: Math.max(0, Math.floor(Number(e.target.value) || 0)) })}
                    className="w-20 rounded-lg border border-slate-200 px-2.5 py-2 text-sm outline-none focus:border-[#007cc2] focus:ring-2 focus:ring-[#007cc2]/20"
                  />
                </li>
              );
            })}
          </ul>
        )}
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Buyer name
            <input name="name" required minLength={2} maxLength={120} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Organisation <span className="font-normal text-slate-400">(optional)</span>
            <input name="organisation" maxLength={160} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Email
            <input name="email" type="email" maxLength={200} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Phone
            <input name="phone" maxLength={40} className={input} />
          </label>
        </div>
        <p className="-mt-2 text-xs text-slate-500">An email or a phone number is needed. Tickets are emailed once the order is confirmed.</p>
        <label className="block text-sm font-semibold">
          Notes
          <textarea name="notes" rows={2} maxLength={2000} className={input} />
        </label>
        <div className="flex items-center justify-between rounded-xl bg-slate-50 px-4 py-3 text-sm">
          <span className="text-slate-600">{count} ticket{count === 1 ? "" : "s"}</span>
          <span className="font-bold">Total {total === 0 ? "Free" : formatMoney(total / 100, event.currency)}</span>
        </div>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Cancel</button>
          <button disabled={busy || tickets.length === 0} className="rounded-xl bg-[#007cc2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006ba8] disabled:opacity-60">
            {busy ? "Saving…" : "Create order"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
