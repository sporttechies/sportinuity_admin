"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";
import { requestStaffReset } from "@/lib/staff-password";

const input =
  "mt-1.5 h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm outline-none transition focus:border-[#007cc2] focus:ring-4 focus:ring-[#007cc2]/15";

export default function ForgotPasswordPage() {
  const [error, setError] = useState("");
  const [sent, setSent] = useState(false);
  const [busy, setBusy] = useState(false);

  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true);
    setError("");
    try {
      await requestStaffReset(String(f.get("email") || "").trim());
      setSent(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="grid min-h-dvh place-items-center px-4 py-10">
      <form onSubmit={submit} className="w-full max-w-sm space-y-4 rounded-3xl border border-slate-200 bg-white p-8 shadow-sm">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.16em] text-[#17633e]">Sportinuity · Manager</p>
          <h1 className="mt-1 text-2xl font-bold">Reset your password</h1>
          <p className="mt-1 text-sm text-slate-500">Enter your email and we'll send you a link.</p>
        </div>
        <label className="block text-sm font-semibold">Email<input name="email" type="email" required autoComplete="email" className={input} /></label>
        {error && <p role="alert" className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm font-medium text-red-700">{error}</p>}
        {sent && <p role="status" className="rounded-xl border border-[#d6ecdf] bg-[#eaf5ee] px-3.5 py-3 text-sm font-medium text-[#1c673e]">If there's an account for that email, we've sent a link to reset the password. It works for 1 hour.</p>}
        <button disabled={busy} className="w-full rounded-xl bg-[#007cc2] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#006ba8] disabled:opacity-60">{busy ? "Sending…" : "Send reset link"}</button>
        <p className="text-center text-sm"><Link href="/login" className="font-semibold text-[#007cc2] hover:underline">Back to sign in</Link></p>
      </form>
    </main>
  );
}
