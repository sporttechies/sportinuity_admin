"use client";

import { useEffect, useState } from "react";
import { eventsApi, travelApi, type EventItem, type Trip } from "@/lib/api";
import { formatDateRange } from "@/lib/constants";
import { Modal, ErrorNote } from "@/components/modal";
import { TripStatusBadge } from "@/components/trip-status";

/** Picks which Sports Travel trips are offered with this event. */
export function EventTripsForm({ event, onClose, onSaved }: { event: EventItem; onClose: () => void; onSaved: (e: EventItem) => void }) {
  const [trips, setTrips] = useState<Trip[] | null>(null);
  const [picked, setPicked] = useState<Set<string>>(new Set((event.trips ?? []).map((t) => t.id)));
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    travelApi
      .list({ status: "draft,published,closed" })
      .then((r) => setTrips(r.data))
      .catch((e) => setError(e instanceof Error ? e.message : "Could not load trips."));
  }, []);

  async function save() {
    setBusy(true);
    setError("");
    try {
      onSaved(await eventsApi.setTrips(event.id, [...picked]));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save.");
      setBusy(false);
    }
  }

  const toggle = (id: string) =>
    setPicked((cur) => {
      const next = new Set(cur);
      if (!next.delete(id)) next.add(id);
      return next;
    });

  return (
    <Modal title="Trips for this event" onClose={onClose}>
      <div className="space-y-4">
        {!trips && !error && <p className="text-sm text-slate-500" aria-busy="true">Loading trips…</p>}
        {trips && trips.length === 0 && <p className="text-sm text-slate-500">No trips yet. Create one under Travel first.</p>}
        <ul className="max-h-72 space-y-2 overflow-y-auto">
          {trips?.map((t) => (
            <li key={t.id}>
              <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-slate-200 p-3 hover:bg-slate-50">
                <input type="checkbox" checked={picked.has(t.id)} onChange={() => toggle(t.id)} className="mt-1 size-4 accent-[#007cc2]" />
                <span className="min-w-0 flex-1">
                  <span className="block text-sm font-semibold">{t.title}</span>
                  <span className="block text-xs text-slate-500">{t.destination} · {formatDateRange(t.startDate, t.endDate)}</span>
                </span>
                <TripStatusBadge status={t.status} />
              </label>
            </li>
          ))}
        </ul>
        <p className="text-xs text-slate-500">Visitors only see a linked trip once it is published.</p>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Cancel</button>
          <button disabled={busy || !trips} onClick={save} className="rounded-xl bg-[#007cc2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006ba8] disabled:opacity-60">
            {busy ? "Saving…" : "Save"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
