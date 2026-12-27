"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Lock, ShieldCheck, Building2, ArrowRight } from "lucide-react";

const DEMO_ACCOUNTS = [
  {
    label: "GuestLoop Super Administrator",
    email: "admin@guestloop.co.za",
    pass: "AdminPass2026!",
    role: "Administration Portal (All 3 Properties + Financials + Kill Switch)",
  },
  {
    label: "Klein Karoo Boutique Guesthouse",
    email: "owner@kleinkaroo.demo",
    pass: "DemoPass2026!",
    role: "Guesthouse Owner (Growth R4,500 • Oudtshoorn • 12 Guests + Duplicates)",
  },
  {
    label: "Umhlanga Oceanview Lodge",
    email: "owner@umhlangaocean.demo",
    pass: "DemoPass2026!",
    role: "Guesthouse Owner (Premium R7,500 • Isolated KZN Tenant)",
  },
  {
    label: "Stellenbosch Vineyard Cottage",
    email: "owner@stellenboschvine.demo",
    pass: "DemoPass2026!",
    role: "Guesthouse Owner (Starter R2,500 • Isolated Winelands Tenant)",
  },
];

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submitLogin(loginEmail: string, loginPassword: string) {
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: loginEmail, password: loginPassword }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Sign-in failed");
      } else {
        router.push(data.redirectTo || "/portal");
        router.refresh();
      }
    } catch {
      setError("Unable to reach authentication server");
    } finally {
      setLoading(false);
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    void submitLogin(email, password);
  }

  return (
    <div className="flex min-h-screen flex-col bg-ivory-100 lg:flex-row">
      {/* Left Hospitality Brand Column */}
      <div className="flex flex-col justify-between bg-karoo-900 p-8 text-white lg:w-5/12 lg:p-14">
        <div>
          <Link href="/" className="inline-flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-winelands-600 text-white">
              <span className="font-serif text-xl font-bold">G</span>
            </div>
            <div>
              <p className="text-base font-bold leading-none">GuestLoop</p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.2em] text-terracotta-400">
                Hospitality Solutions
              </p>
            </div>
          </Link>

          <h1 className="mt-12 font-serif text-3xl font-bold leading-tight sm:text-4xl">
            Turning One-Time Guests Into Lifelong Customers.
          </h1>
          <p className="mt-4 text-sm leading-relaxed text-stone-300">
            Sign in to either the GuestLoop Administration Control Centre or your
            establishment&apos;s isolated Guesthouse Client Portal.
          </p>
        </div>

        <div className="mt-10 space-y-3 border-t border-stone-800 pt-6 text-xs text-stone-400">
          <div className="flex items-center gap-2 text-emerald-300">
            <ShieldCheck className="h-4 w-4" />
            Strict Multi-Tenant Database Isolation &amp; POPIA Audit Trails
          </div>
          <div className="flex items-center gap-2">
            <Building2 className="h-4 w-4 text-terracotta-400" />
            Separate Environments for GuestLoop Admins &amp; Client Properties
          </div>
          <div className="flex items-center gap-2">
            <Lock className="h-4 w-4 text-stone-400" />
            HTTP-Only Signed Sessions • Bcrypt Password Security
          </div>
        </div>
      </div>

      {/* Right Login Form + Quick Demo Selector */}
      <div className="flex flex-1 items-center justify-center p-6 sm:p-12">
        <div className="w-full max-w-lg space-y-6">
          <div className="card-surface p-8">
            <h2 className="font-serif text-2xl font-bold text-karoo-900">
              Portal Sign In
            </h2>
            <p className="mt-1 text-sm text-stone-500">
              Enter your GuestLoop administrator or guesthouse credentials.
            </p>

            {error && (
              <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-4">
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                  Email Address
                </label>
                <input
                  required
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="name@establishment.co.za"
                  className="input-field"
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                  Password
                </label>
                <input
                  required
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••••••"
                  className="input-field"
                />
              </div>

              <button
                type="submit"
                disabled={loading}
                className="btn-primary w-full py-3"
              >
                {loading ? "Signing in..." : "Sign In to Portal"}
                <ArrowRight className="h-4 w-4" />
              </button>
            </form>
          </div>

          {/* One-Click Demo Account Switcher */}
          <div className="card-surface p-6">
            <p className="text-xs font-semibold uppercase tracking-wider text-terracotta-600">
              Demo Test Accounts (One-Click Fill / Sign In)
            </p>
            <div className="mt-3 grid gap-2.5">
              {DEMO_ACCOUNTS.map((acc) => (
                <button
                  key={acc.email}
                  type="button"
                  disabled={loading}
                  onClick={() => {
                    setEmail(acc.email);
                    setPassword(acc.pass);
                    void submitLogin(acc.email, acc.pass);
                  }}
                  className="flex items-center justify-between rounded-xl border border-stone-200 bg-ivory-50 px-3.5 py-2.5 text-left transition hover:border-winelands-600 hover:bg-white"
                >
                  <div className="min-w-0 pr-3">
                    <p className="truncate text-xs font-bold text-karoo-900">
                      {acc.label}
                    </p>
                    <p className="truncate text-[11px] text-stone-500">{acc.role}</p>
                    <p className="mt-0.5 font-mono text-[10px] text-winelands-700">
                      {acc.email} / {acc.pass}
                    </p>
                  </div>
                  <ArrowRight className="h-4 w-4 shrink-0 text-winelands-700" />
                </button>
              ))}
            </div>
          </div>

          <p className="text-center text-xs text-stone-500">
            <Link href="/" className="hover:text-karoo-900">
              ← Back to GuestLoop Website
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
