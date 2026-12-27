"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";
import { Menu, X, ShieldCheck, ArrowRight, Phone, Mail, MapPin } from "lucide-react";

const NAV_LINKS = [
  { href: "/", label: "Home" },
  { href: "/services", label: "Services" },
  { href: "/how-it-works", label: "How It Works" },
  { href: "/pricing", label: "Pricing" },
  { href: "/about", label: "About Us" },
  { href: "/contact", label: "Contact" },
];

export function PublicShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const [mobileOpen, setMobileOpen] = useState(false);

  return (
    <div className="flex min-h-screen flex-col bg-ivory-50 text-karoo-900">
      <header className="sticky top-0 z-40 border-b border-stone-200/80 bg-ivory-50/95 backdrop-blur">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-4 py-3.5 sm:px-6 lg:px-8">
          <Link href="/" className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-winelands-700 text-white shadow-sm">
              <span className="font-serif text-xl font-bold tracking-tight">G</span>
            </div>
            <div>
              <div className="text-base font-bold leading-none tracking-tight text-karoo-900">
                GuestLoop
              </div>
              <div className="mt-0.5 text-[10px] font-semibold uppercase tracking-[0.18em] text-winelands-700">
                Hospitality Solutions
              </div>
            </div>
          </Link>

          <nav className="hidden items-center gap-7 lg:flex">
            {NAV_LINKS.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`text-sm font-medium transition ${
                    active
                      ? "text-winelands-700 underline decoration-terracotta-500 decoration-2 underline-offset-8"
                      : "text-stone-600 hover:text-karoo-900"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="hidden items-center gap-3 lg:flex">
            <Link href="/login" className="btn-secondary py-2 text-xs">
              Client & Admin Login
            </Link>
            <Link href="/contact#consultation" className="btn-primary py-2 text-xs">
              Book a Consultation
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>

          <button
            type="button"
            onClick={() => setMobileOpen(!mobileOpen)}
            className="rounded-lg p-2 text-stone-700 hover:bg-stone-100 lg:hidden"
            aria-label="Toggle navigation menu"
          >
            {mobileOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </button>
        </div>

        {mobileOpen && (
          <div className="border-t border-stone-200 bg-white px-4 py-4 lg:hidden">
            <div className="flex flex-col gap-3">
              {NAV_LINKS.map((item) => (
                <Link
                  key={item.href}
                  href={item.href}
                  onClick={() => setMobileOpen(false)}
                  className="rounded-lg px-3 py-2 text-sm font-medium text-stone-800 hover:bg-stone-100"
                >
                  {item.label}
                </Link>
              ))}
              <div className="mt-2 flex flex-col gap-2 border-t border-stone-100 pt-3">
                <Link
                  href="/login"
                  onClick={() => setMobileOpen(false)}
                  className="btn-secondary w-full"
                >
                  Client & Admin Login
                </Link>
                <Link
                  href="/contact#consultation"
                  onClick={() => setMobileOpen(false)}
                  className="btn-primary w-full"
                >
                  Book a Consultation
                </Link>
              </div>
            </div>
          </div>
        )}
      </header>

      <main className="flex-1">{children}</main>

      <footer className="border-t border-stone-200 bg-karoo-900 text-stone-300">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="grid gap-10 md:grid-cols-4">
            <div className="md:col-span-2">
              <div className="flex items-center gap-2.5">
                <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-winelands-600 text-white">
                  <span className="font-serif text-lg font-bold">G</span>
                </div>
                <div>
                  <div className="text-base font-bold text-white">
                    GuestLoop Hospitality Solutions
                  </div>
                  <div className="text-xs text-terracotta-400">
                    Turning One-Time Guests Into Lifelong Customers.
                  </div>
                </div>
              </div>
              <p className="mt-4 max-w-md text-sm leading-relaxed text-stone-400">
                Independently owned South African hospitality CRM & guest retention
                technology built to help guesthouses, boutique hotels, B&amp;Bs, and
                safari lodges convert first-time OTA visitors into loyal direct-booking
                customers — without ongoing third-party CRM subscriptions.
              </p>
              <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-winelands-600/60 bg-winelands-900/60 px-3.5 py-1.5 text-xs text-winelands-200">
                <ShieldCheck className="h-4 w-4 text-emerald-400" />
                POPIA Act 4 of 2013 Compliant Architecture
              </div>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                Platform
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li><Link href="/services" className="hover:text-white">Services & Modules</Link></li>
                <li><Link href="/how-it-works" className="hover:text-white">How It Works</Link></li>
                <li><Link href="/pricing" className="hover:text-white">Pricing Packages</Link></li>
                <li><Link href="/login" className="hover:text-white">Guesthouse Portal Login</Link></li>
                <li><Link href="/login" className="hover:text-white">Administration Portal</Link></li>
              </ul>
            </div>

            <div>
              <h3 className="text-xs font-semibold uppercase tracking-wider text-white">
                Legal & Contact
              </h3>
              <ul className="mt-4 space-y-2.5 text-sm">
                <li className="flex items-center gap-2"><Mail className="h-3.5 w-3.5 text-terracotta-400" /> hello@guestloop.co.za</li>
                <li className="flex items-center gap-2"><Phone className="h-3.5 w-3.5 text-terracotta-400" /> +27 21 813 4200</li>
                <li className="flex items-center gap-2"><MapPin className="h-3.5 w-3.5 text-terracotta-400" /> Cape Town &amp; Pretoria, South Africa</li>
                <li className="pt-2"><Link href="/privacy-policy" className="hover:text-white">POPIA Privacy Policy</Link></li>
                <li><Link href="/terms-and-conditions" className="hover:text-white">Terms &amp; Conditions</Link></li>
              </ul>
            </div>
          </div>

          <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-stone-800 pt-6 text-xs text-stone-500 sm:flex-row">
            <p>© {new Date().getFullYear()} GuestLoop Hospitality Solutions (Pty) Ltd. All rights reserved.</p>
            <p>Built in South Africa for Independent Hospitality Establishments.</p>
          </div>
        </div>
      </footer>
    </div>
  );
}
