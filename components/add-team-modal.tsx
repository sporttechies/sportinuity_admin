"use client";

import { useEffect, useMemo, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";
import { editionsApi, managerApi, type Edition, type NewTeamInput } from "@/lib/api";
import { SPORTS, countryName } from "@/lib/constants";
import { ErrorNote, Modal } from "@/components/modal";

const input =
  "mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-normal outline-none focus:border-[#007cc2] focus:ring-2 focus:ring-[#007cc2]/20";

const EMPTY: NewTeamInput = {
  teamName: "", sport: "Football", country: "KE", city: "", adminName: "", adminEmail: "", access: "invite",
  password: "", editionId: "", ageCategory: "", coachName: "", coachEmail: "", coachPhone: "",
};

/** Every two-letter code that has a real country name, sorted by name. */
function useCountries() {
  return useMemo(() => {
    const out: { code: string; name: string }[] = [];
    for (let a = 65; a <= 90; a++)
      for (let b = 65; b <= 90; b++) {
        const code = String.fromCharCode(a, b);
        const name = countryName(code);
        if (name && name !== code && !/unknown/i.test(name)) out.push({ code, name });
      }
    return out.sort((x, y) => x.name.localeCompare(y.name));
  }, []);
}

export function AddTeamModal({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const countries = useCountries();
  const [f, setF] = useState<NewTeamInput>(EMPTY);
  const [editions, setEditions] = useState<Edition[]>([]);
  const [sports, setSports] = useState<string[]>(SPORTS);
  const [ages, setAges] = useState<string[]>([]);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = <K extends keyof NewTeamInput>(k: K, v: NewTeamInput[K]) => setF((p) => ({ ...p, [k]: v }));

  useEffect(() => {
    editionsApi.list().then((e) => setEditions(e.filter((x) => x.isOpen))).catch(() => {});
    managerApi.teamOptions().then((o) => (setSports(o.sports), setAges(o.ageCategories))).catch(() => {});
  }, []);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setError("");
    if (f.access === "password" && f.password!.length < 8) return setError("Use a password of at least 8 characters, or choose to email an invite.");
    setBusy(true);
    try {
      const team = await managerApi.createTeam({ ...f, password: f.access === "password" ? f.password : undefined });
      router.push(`/teams/${team.id}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not create the team.");
      setBusy(false);
    }
  }

  return (
    <Modal title="Add a team" onClose={onClose} wide>
      <form onSubmit={submit} className="space-y-5 p-6">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold sm:col-span-2">Team name
            <input className={input} value={f.teamName} onChange={(e) => set("teamName", e.target.value)} maxLength={120} required />
          </label>
          <label className="block text-sm font-semibold">Sport
            <select className={input} value={f.sport} onChange={(e) => set("sport", e.target.value)}>
              {sports.map((s) => <option key={s}>{s}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">Country
            <select className={input} value={f.country} onChange={(e) => set("country", e.target.value)}>
              {countries.map((c) => <option key={c.code} value={c.code}>{c.name}</option>)}
            </select>
          </label>
          <label className="block text-sm font-semibold">City <span className="font-normal text-slate-500">(optional)</span>
            <input className={input} value={f.city} onChange={(e) => set("city", e.target.value)} maxLength={120} />
          </label>
          <label className="block text-sm font-semibold">Edition <span className="font-normal text-slate-500">(optional)</span>
            <select className={input} value={f.editionId} onChange={(e) => set("editionId", e.target.value)}>
              <option value="">None</option>
              {editions.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
            </select>
          </label>
          {ages.length > 0 && (
            <label className="block text-sm font-semibold">Age category <span className="font-normal text-slate-500">(optional)</span>
              <select className={input} value={f.ageCategory} onChange={(e) => set("ageCategory", e.target.value)}>
                <option value="">Not set</option>
                {ages.map((a) => <option key={a}>{a}</option>)}
              </select>
            </label>
          )}
        </div>

        <fieldset className="space-y-4 rounded-2xl border border-slate-200 p-4">
          <legend className="px-1 text-sm font-bold">Team admin (signs in for the team)</legend>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold">Name
              <input className={input} value={f.adminName} onChange={(e) => set("adminName", e.target.value)} maxLength={120} required />
            </label>
            <label className="block text-sm font-semibold">Email
              <input className={input} type="email" value={f.adminEmail} onChange={(e) => set("adminEmail", e.target.value)} required />
            </label>
          </div>
          <div className="space-y-2 text-sm">
            <label className="flex items-start gap-2">
              <input type="radio" name="access" className="mt-1 accent-[#007cc2]" checked={f.access === "invite"} onChange={() => set("access", "invite")} />
              <span><strong>Email an invite (recommended).</strong> The admin chooses their own password from a link that works for 7 days.</span>
            </label>
            <label className="flex items-start gap-2">
              <input type="radio" name="access" className="mt-1 accent-[#007cc2]" checked={f.access === "password"} onChange={() => set("access", "password")} />
              <span><strong>Set a password now.</strong> You share it with them yourself. It is never emailed.</span>
            </label>
            {f.access === "password" && (
              <label className="block font-semibold">Password
                <input className={input} type="text" autoComplete="off" value={f.password} onChange={(e) => set("password", e.target.value)} minLength={8} maxLength={128} />
              </label>
            )}
          </div>
        </fieldset>

        <fieldset className="space-y-4 rounded-2xl border border-slate-200 p-4">
          <legend className="px-1 text-sm font-bold">Coach <span className="font-normal text-slate-500">(optional)</span></legend>
          <div className="grid gap-4 sm:grid-cols-3">
            <label className="block text-sm font-semibold">Name
              <input className={input} value={f.coachName} onChange={(e) => set("coachName", e.target.value)} maxLength={120} />
            </label>
            <label className="block text-sm font-semibold">Email
              <input className={input} type="email" value={f.coachEmail} onChange={(e) => set("coachEmail", e.target.value)} />
            </label>
            <label className="block text-sm font-semibold">Phone
              <input className={input} type="tel" value={f.coachPhone} onChange={(e) => set("coachPhone", e.target.value)} />
            </label>
          </div>
        </fieldset>

        <ErrorNote message={error} />
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="rounded-xl border border-slate-200 px-4 py-2.5 text-sm font-semibold hover:bg-slate-50">Cancel</button>
          <button disabled={busy} className="rounded-xl bg-[#007cc2] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#006ba8] disabled:opacity-60">
            {busy ? "Creating…" : f.access === "invite" ? "Create team and send invite" : "Create team"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
