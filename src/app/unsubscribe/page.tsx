"use client";

import { Suspense, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { CheckCircle2, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

function UnsubscribeInner() {
  const params = useSearchParams();
  const token = params.get("token") || "";

  const [info, setInfo] = useState<{
    guestName: string;
    email: string | null;
    marketingConsentStatus: string;
    organizationName: string;
  } | null>(null);
  const [reason, setReason] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) {
      setError(
        "No unsubscribe token provided. Please use the personal unsubscribe link included in your email or message."
      );
      setLoading(false);
      return;
    }
    fetch(`/api/public/unsubscribe?token=${encodeURIComponent(token)}`)
      .then(async (r) => {
        const d = await r.json();
        if (!r.ok) throw new Error(d.error || "Invalid link");
        setInfo(d);
      })
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [token]);

  async function handleOptOut() {
    setError("");
    const res = await fetch("/api/public/unsubscribe", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token, reason }),
    });
    const data = await res.json();
    if (!res.ok) setError(data.error || "Failed to process opt-out");
    else setMessage(data.message);
  }

  return (
    <section className="mx-auto max-w-xl px-4 py-20 sm:px-6">
      <div className="card-surface p-8">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-winelands-700">
          <ShieldCheck className="h-4 w-4" /> POPIA Marketing Preferences
        </div>
        <h1 className="mt-3 font-serif text-3xl font-bold text-karoo-900">
          Unsubscribe From Marketing
        </h1>

        {loading ? (
          <p className="mt-4 text-sm text-stone-500">Verifying your preferences...</p>
        ) : error ? (
          <div className="mt-4 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700">
            {error}
          </div>
        ) : message ? (
          <div className="mt-5 flex items-start gap-3 rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
            <span>{message}</span>
          </div>
        ) : info ? (
          <div className="mt-5 space-y-4">
            <p className="text-sm text-stone-600">
              Guest: <strong>{info.guestName}</strong> ({info.email || "Profile on file"})
              <br />
              Establishment: <strong>{info.organizationName}</strong>
              <br />
              Current status:{" "}
              <span className="font-semibold">{info.marketingConsentStatus}</span>
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold text-stone-700">
                Optional feedback
              </label>
              <input
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                placeholder="Optional reason for opting out"
                className="input-field"
              />
            </div>
            <button
              type="button"
              onClick={handleOptOut}
              className="btn-primary w-full py-2.5"
            >
              Confirm Marketing Opt-Out
            </button>
          </div>
        ) : null}
      </div>
    </section>
  );
}

export default function UnsubscribePage() {
  return (
    <PublicShell>
      <Suspense fallback={<div className="p-12 text-center text-sm">Loading...</div>}>
        <UnsubscribeInner />
      </Suspense>
    </PublicShell>
  );
}
