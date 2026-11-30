"use client";

import { useState, type FormEvent } from "react";
import { eventsApi, type EventCategory, type EventInput, type EventItem, type EventService } from "@/lib/api";
import { EVENT_CATEGORY_LABELS, EVENT_SERVICE_LABELS, SUPPLIER_COUNTRIES, countryName, currencyOptions } from "@/lib/constants";
import { Modal, ErrorNote } from "@/components/modal";

const input =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#007cc2] focus:ring-2 focus:ring-[#007cc2]/20";
const CATEGORIES = Object.keys(EVENT_CATEGORY_LABELS) as EventCategory[];
const SERVICES = Object.keys(EVENT_SERVICE_LABELS) as EventService[];

/** Creates or edits an event's details. Tickets and linked trips are managed on the event page. */
export function EventForm({ event, onClose, onSaved }: { event?: EventItem; onClose: () => void; onSaved: (e: EventItem) => void }) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const currencies = currencyOptions();

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const text = (k: string) => String(f.get(k) || "").trim() || null;
    const body: EventInput = {
      title: String(f.get("title") || "").trim(),
      category: String(f.get("category")) as EventCategory,
      sport: text("sport"),
      venue: text("venue"),
      city: String(f.get("city") || "").trim(),
      country: text("country"),
      startDate: String(f.get("startDate") || ""),
      endDate: String(f.get("endDate") || ""),
      startTime: text("startTime"),
      summary: text("summary"),
      description: text("description"),
      coverImageUrl: text("coverImageUrl"),
      websiteUrl: text("websiteUrl"),
      organiserName: text("organiserName"),
      organiserEmail: text("organiserEmail"),
      currency: String(f.get("currency") || "USD"),
      services: f.getAll("services").map(String) as EventService[],
      featured: f.get("featured") === "on",
    };
    setBusy(true);
    setError("");
    try {
      onSaved(event ? await eventsApi.update(event.id, body) : await eventsApi.create(body));
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the event.");
      setBusy(false);
    }
  }

  return (
    <Modal title={event ? "Edit event" : "New event"} onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">
          Title
          <input name="title" required minLength={3} maxLength={160} defaultValue={event?.title ?? ""} placeholder="Nairobi Derby" className={input} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Category
            <select name="category" defaultValue={event?.category ?? "match"} className={input}>
              {CATEGORIES.map((c) => <option key={c} value={c}>{EVENT_CATEGORY_LABELS[c]}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">
            Sport
            <input name="sport" maxLength={60} defaultValue={event?.sport ?? ""} placeholder="Football" className={input} />
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm font-semibold">
            Venue
            <input name="venue" maxLength={160} defaultValue={event?.venue ?? ""} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            City
            <input name="city" required maxLength={120} defaultValue={event?.city ?? ""} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Country
            <select name="country" defaultValue={event?.country ?? ""} className={input}>
              <option value="">—</option>
              {SUPPLIER_COUNTRIES.map((c) => <option key={c} value={c}>{countryName(c)}</option>)}
            </select>
          </label>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block text-sm font-semibold">
            Starts
            <input name="startDate" type="date" required defaultValue={event?.startDate ?? ""} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Ends
            <input name="endDate" type="date" required defaultValue={event?.endDate ?? ""} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Start time
            <input name="startTime" type="time" defaultValue={event?.startTime ?? ""} className={input} />
          </label>
        </div>
        <label className="block text-sm font-semibold">
          Short summary <span className="font-normal text-slate-400">(up to 300 characters, needed to publish)</span>
          <input name="summary" maxLength={300} defaultValue={event?.summary ?? ""} className={input} />
        </label>
        <label className="block text-sm font-semibold">
          Full description
          <textarea name="description" rows={4} maxLength={8000} defaultValue={event?.description ?? ""} className={input} />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Cover image link
            <input name="coverImageUrl" type="url" maxLength={500} defaultValue={event?.coverImageUrl ?? ""} placeholder="https://…" className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Event website
            <input name="websiteUrl" type="url" maxLength={500} defaultValue={event?.websiteUrl ?? ""} placeholder="https://…" className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Organiser
            <input name="organiserName" maxLength={160} defaultValue={event?.organiserName ?? ""} className={input} />
          </label>
          <label className="block text-sm font-semibold">
            Organiser email
            <input name="organiserEmail" type="email" maxLength={200} defaultValue={event?.organiserEmail ?? ""} className={input} />
          </label>
        </div>
        <fieldset>
          <legend className="text-sm font-semibold">Related services to show</legend>
          <div className="mt-2 flex flex-wrap gap-x-5 gap-y-2">
            {SERVICES.map((s) => (
              <label key={s} className="flex items-center gap-2 text-sm">
                <input type="checkbox" name="services" value={s} defaultChecked={event?.services.includes(s)} className="size-4 accent-[#007cc2]" />
                {EVENT_SERVICE_LABELS[s]}
              </label>
            ))}
          </div>
        </fieldset>
        <div className="flex flex-wrap items-end justify-between gap-4">
          <label className="block text-sm font-semibold">
            Ticket currency
            <select name="currency" defaultValue={event?.currency ?? "USD"} className={input}>
              {currencies.map((c) => <option key={c.code} value={c.code}>{c.label}</option>)}
            </select>
          </label>
          <label className="flex items-center gap-2 pb-2.5 text-sm font-semibold">
            <input type="checkbox" name="featured" defaultChecked={event?.featured} className="size-4 accent-[#007cc2]" />
            Feature on the marketplace
          </label>
        </div>
        <ErrorNote message={error} />
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Cancel</button>
          <button disabled={busy} className="rounded-xl bg-[#007cc2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006ba8] disabled:opacity-60">
            {busy ? "Saving…" : event ? "Save changes" : "Create event"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
