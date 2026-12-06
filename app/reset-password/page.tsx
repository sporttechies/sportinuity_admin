"use client";

import { FormEvent, Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { setStaffPassword } from "@/lib/staff-password";

const input =
  "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[#007cc2] focus:ring-4 focus:ring-[#007cc2]/15";
const button = "block w-full rounded-xl bg-[#007cc2] px-4 py-2.5 text-center text-sm font-semibold text-white transition hover:bg-[#006ba8] disabled:opacity-60";

function Shell({ title, subtitle, children }: { title: string; subtitle?: string; children: React.ReactNode }) {
  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <div className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#17633e]">Sportinuity · Manager</p>
          <h1 className="mt-1 text-2xl font-bold">{title}</h1>
          {subtitle && <p className="mt-1 text-sm text-slate-500">{subtitle}</p>}
        </div>
        {children}
      </div>
    </main>
  );
}

function Form() {
  const token = useSearchParams().get("token") || "";
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const pw = String(f.get("pw")), pw2 = String(f.get("pw2"));
    if (pw.length < 8) return setError("Use at least 8 characters.");
    if (pw !== pw2) return setError("The two passwords don't match.");
    setBusy(true);
    setError("");
    try {
      await setStaffPassword(token, pw);
      setDone(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
      setBusy(false);
    }
  }

  if (!token) return <Shell title="Link not valid" subtitle="This link is incomplete. Open it again from your email."><Link href="/forgot-password" className={button}>Get a new link</Link></Shell>;
  if (done) return <Shell title="Password saved" subtitle="You can sign in with your new password now."><Link href="/login" className={button}>Go to sign in</Link></Shell>;
  return (
    <Shell title="Choose your password" subtitle="At least 8 characters.">
      <form onSubmit={submit} className="space-y-4">
        <label className="block text-sm font-semibold">New password<input name="pw" type="password" required autoComplete="new-password" className={input} /></label>
        <label className="block text-sm font-semibold">Repeat it<input name="pw2" type="password" required autoComplete="new-password" className={input} /></label>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-700">{error}</p>}
        <button disabled={busy} className={button}>{busy ? "Saving…" : "Save password"}</button>
      </form>
    </Shell>
  );
}

export default function ResetPasswordPage() {
  return (
    <Suspense fallback={null}>
      <Form />
    </Suspense>
  );
}
