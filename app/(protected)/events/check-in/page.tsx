"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { CheckCircle2, XCircle } from "lucide-react";
import { ApiError, eventsApi, ordersApi, type EventItem } from "@/lib/api";
import { formatDateTime } from "@/lib/constants";
import { EventsTabs } from "@/components/events-tabs";

type Scan = {
  id: number;
  ok: boolean;
  code: string;
  title: string;
  lines: string[];
};

export default function CheckInPage() {
  const [events, setEvents] = useState<EventItem[]>([]);
  const [eventId, setEventId] = useState("");
  const [code, setCode] = useState("");
  const [busy, setBusy] = useState(false);
  const [scans, setScans] = useState<Scan[]>([]);
  const input = useRef<HTMLInputElement>(null);
  const counter = useRef(0);

  useEffect(() => {
    eventsApi.list({ status: "published" }).then((r) => setEvents(r.data)).catch(() => {});
    input.current?.focus();
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    const value = code.trim();
    if (!value) return;
    setBusy(true);
    const id = ++counter.current;
    try {
      const r = await ordersApi.checkIn(value, eventId);
      setScans((s) => [{ id, ok: true, code: value.toUpperCase(), title: "Let them in", lines: [`${r.ticketName} · ${r.holderName}`, `${r.eventTitle} · order ${r.orderReference}`] }, ...s].slice(0, 20));
    } catch (err) {
      const d = err instanceof ApiError ? (err.details as { checkedInAt?: string; holderName?: string; ticketName?: string } | undefined) : undefined;
      const lines = [err instanceof Error ? err.message : "Could not check this ticket."];
      if (d?.checkedInAt) lines.push(`Used ${formatDateTime(d.checkedInAt)}${d.holderName ? ` · ${d.holderName}` : ""}`);
      setScans((s) => [{ id, ok: false, code: value.toUpperCase(), title: "Do not admit", lines }, ...s].slice(0, 20));
    } finally {
      setBusy(false);
      setCode("");
      input.current?.focus();
    }
  }

  const last = scans[0];
  return (
    <div className="space-y-5">
      <EventsTabs active="check-in" />
      <form onSubmit={submit} className="max-w-xl space-y-3 rounded-2xl border border-slate-200 bg-white p-5">
        <label className="block text-sm font-semibold">
          Event <span className="font-normal text-slate-400">(optional, rejects tickets for other events)</span>
          <select value={eventId} onChange={(e) => setEventId(e.target.value)} className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#007cc2] focus:ring-2 focus:ring-[#007cc2]/20">
            <option value="">Any event</option>
            {events.map((e) => <option key={e.id} value={e.id}>{e.title}</option>)}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Ticket code
          <input
            ref={input}
            value={code}
            onChange={(e) => setCode(e.target.value)}
            autoComplete="off"
            autoCapitalize="characters"
            spellCheck={false}
            placeholder="Scan or type the code"
            className="mt-1.5 w-full rounded-xl border border-slate-200 px-3.5 py-3 font-mono text-lg tracking-wider outline-none focus:border-[#007cc2] focus:ring-2 focus:ring-[#007cc2]/20"
          />
        </label>
        <button disabled={busy || !code.trim()} className="w-full rounded-xl bg-[#007cc2] px-4 py-3 text-sm font-semibold text-white hover:bg-[#006ba8] disabled:opacity-60">
          {busy ? "Checking…" : "Check in"}
        </button>
        <p className="text-xs text-slate-500">A barcode scanner that types into this box works too: it submits on Enter.</p>
      </form>

      {last && (
        <div role="status" className={`flex max-w-xl items-start gap-4 rounded-2xl p-5 ${last.ok ? "bg-[#eaf5ee] text-[#1c673e]" : "bg-red-50 text-red-700"}`}>
          {last.ok ? <CheckCircle2 className="size-10 shrink-0" /> : <XCircle className="size-10 shrink-0" />}
          <div>
            <p className="text-xl font-bold">{last.title}</p>
            {last.lines.map((l) => <p key={l} className="text-sm">{l}</p>)}
          </div>
        </div>
      )}

      {scans.length > 1 && (
        <div className="max-w-xl rounded-2xl border border-slate-200 bg-white p-5">
          <h2 className="mb-2 text-sm font-bold">Recent scans</h2>
          <ul className="divide-y divide-slate-100 text-sm">
            {scans.slice(1).map((s) => (
              <li key={s.id} className="flex items-start justify-between gap-3 py-2">
                <span className="font-mono text-xs">{s.code}</span>
                <span className={`text-right ${s.ok ? "text-[#1c673e]" : "text-red-600"}`}>{s.ok ? "Admitted" : s.lines[0]}</span>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
