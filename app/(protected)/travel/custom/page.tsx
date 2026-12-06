"use client";

import { Suspense, useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Search } from "lucide-react";
import { customApi, type CustomRequestRow, type CustomRequestStatus } from "@/lib/api";
import { CUSTOMER_TYPE_LABELS, formatDate, formatMoney } from "@/lib/constants";
import { ErrorNote } from "@/components/modal";
import { TravelTabs } from "@/components/travel-tabs";
import { CUSTOM_STATUS_LABELS, CustomStatusBadge } from "@/components/custom-status";

const STATUSES = Object.keys(CUSTOM_STATUS_LABELS) as CustomRequestStatus[];

function CustomList() {
  const router = useRouter();
  const params = useSearchParams();
  const status = params.get("status") || "";
  const q = params.get("q") || "";
  const [search, setSearch] = useState(q);
  const [rows, setRows] = useState<CustomRequestRow[]>([]);
  const [counts, setCounts] = useState<Partial<Record<CustomRequestStatus, number>>>({});
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const loadId = useRef(0);

  const setFilter = useCallback(
    (patch: Record<string, string>) => {
      const next = new URLSearchParams(params.toString());
      Object.entries(patch).forEach(([k, v]) => (v ? next.set(k, v) : next.delete(k)));
      router.replace(`/travel/custom${next.toString() ? `?${next}` : ""}`);
    },
    [params, router],
  );

  useEffect(() => setSearch(q), [q]);
  useEffect(() => {
    if (search.trim() === q) return;
    const timer = setTimeout(() => setFilter({ q: search.trim() }), 400);
    return () => clearTimeout(timer);
  }, [search, q, setFilter]);

  useEffect(() => {
    const id = ++loadId.current;
    setLoading(true);
    customApi
      .list({ status, q })
      .then((res) => {
        if (id !== loadId.current) return;
        setRows(res.data);
        setCounts(res.counts);
        setError("");
      })
      .catch((err) => id === loadId.current && setError(err instanceof Error ? err.message : "Could not load requests."))
      .finally(() => id === loadId.current && setLoading(false));
  }, [status, q]);

  const all = STATUSES.reduce((n, s) => n + (counts[s] ?? 0), 0);

  return (
    <div className="space-y-5">
      <TravelTabs active="custom" />
      <p className="text-sm text-slate-500">Requests sent from the public &ldquo;Request a custom trip&rdquo; form. Build a quote, send it, and the booking appears once the customer accepts.</p>
      <div className="app-scroll flex gap-2 overflow-x-auto pb-1">
        {[{ key: "", label: "All", n: all }, ...STATUSES.map((s) => ({ key: s, label: CUSTOM_STATUS_LABELS[s], n: counts[s] ?? 0 }))].map((t) => (
          <button
            key={t.label}
            onClick={() => setFilter({ status: t.key })}
            aria-pressed={status === t.key}
            className={`shrink-0 rounded-full px-3.5 py-1.5 text-sm font-semibold transition ${
              status === t.key ? "bg-[#007cc2] text-white" : "bg-white text-slate-600 ring-1 ring-slate-200 hover:bg-slate-50"
            }`}
          >
            {t.label} <span className="opacity-70">{t.n}</span>
          </button>
        ))}
      </div>
      <div className="relative max-w-md">
        <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-slate-400" />
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          aria-label="Search requests"
          placeholder="Reference, name, organisation or destination"
          className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-3 text-sm outline-none focus:border-[#007cc2] focus:ring-4 focus:ring-[#007cc2]/15"
        />
      </div>
      <ErrorNote message={error} />

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white">
        <div className="app-scroll overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-slate-50 text-xs font-semibold uppercase tracking-wide text-slate-500">
              <tr>
                <th className="px-4 py-3">Request</th>
                <th className="px-4 py-3">Customer</th>
                <th className="px-4 py-3">Destination</th>
                <th className="px-4 py-3">People</th>
                <th className="px-4 py-3">Quote</th>
                <th className="px-4 py-3">Status</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rows.map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/60">
                  <td className="px-4 py-3">
                    <Link href={`/travel/custom/${r.id}`} className="font-semibold text-[#007cc2] hover:underline">{r.reference}</Link>
                    <span className="block text-xs text-slate-400">{formatDate(r.createdAt)}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className="block font-medium">{r.organisation || r.contactName}</span>
                    <span className="text-xs text-slate-500">{CUSTOMER_TYPE_LABELS[r.customerType]}{r.organisation ? ` · ${r.contactName}` : ""}</span>
                  </td>
                  <td className="px-4 py-3">
                    {r.destination}
                    <span className="block text-xs text-slate-500">{r.startDate ? formatDate(r.startDate) : r.flexibleDates ? "Flexible dates" : "No dates yet"}</span>
                  </td>
                  <td className="px-4 py-3">{r.travellers}</td>
                  <td className="px-4 py-3">{r.pricePerTravellerCents ? formatMoney((r.pricePerTravellerCents * r.travellers) / 100, r.currency) : "—"}</td>
                  <td className="px-4 py-3"><CustomStatusBadge status={r.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {!loading && rows.length === 0 && <p className="py-12 text-center text-sm text-slate-500">No custom requests found.</p>}
        {loading && <p className="py-6 text-center text-sm text-slate-500" aria-busy="true">Loading…</p>}
      </div>
    </div>
  );
}

export default function CustomRequestsPage() {
  return (
    <Suspense fallback={null}>
      <CustomList />
    </Suspense>
  );
}
