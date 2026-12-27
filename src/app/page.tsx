import Link from "next/link";
import {
  ArrowRight,
  BarChart3,
  CalendarCheck2,
  Check,
  Database,
  Layers,
  MessageSquare,
  RefreshCcw,
  ShieldCheck,
  Sparkles,
  Workflow,
  Award,
  Building2,
} from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

export default function HomePage() {
  return (
    <PublicShell>
      {/* Hero Section */}
      <section className="relative overflow-hidden border-b border-stone-200 bg-gradient-to-b from-ivory-100 via-ivory-50 to-white">
        <div className="mx-auto max-w-7xl px-4 py-16 sm:px-6 sm:py-24 lg:px-8">
          <div className="grid items-center gap-12 lg:grid-cols-12">
            <div className="lg:col-span-6">
              <span className="inline-flex items-center gap-2 rounded-full border border-winelands-200 bg-winelands-50 px-3.5 py-1 text-xs font-semibold text-winelands-800">
                <ShieldCheck className="h-3.5 w-3.5" />
                POPIA-Compliant Hospitality CRM &amp; Guest Retention
              </span>

              <h1 className="mt-6 text-4xl font-bold leading-[1.12] tracking-tight text-karoo-900 sm:text-5xl lg:text-6xl">
                Turning One-Time Guests Into{" "}
                <span className="text-winelands-700">Lifelong Customers.</span>
              </h1>

              <p className="mt-6 max-w-xl text-base leading-relaxed text-stone-600 sm:text-lg">
                GuestLoop Hospitality Solutions empowers South African guesthouses,
                boutique hotels, B&amp;Bs, and safari lodges to retain past visitors,
                automate thoughtful follow-ups, and grow commission-free direct repeat
                bookings — without costly third-party CRM subscriptions.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link href="/contact#consultation" className="btn-primary px-6 py-3 text-sm">
                  Book a Consultation
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/login" className="btn-secondary px-6 py-3 text-sm">
                  Explore Live Demo Portal
                </Link>
              </div>

              <div className="mt-10 grid grid-cols-3 gap-6 border-t border-stone-200 pt-6">
                <div>
                  <p className="font-serif text-2xl font-bold text-winelands-700 sm:text-3xl">
                    15–18%
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    Typical OTA commission saved per repeat direct stay
                  </p>
                </div>
                <div>
                  <p className="font-serif text-2xl font-bold text-karoo-900 sm:text-3xl">
                    6
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    Preconfigured hospitality retention workflows
                  </p>
                </div>
                <div>
                  <p className="font-serif text-2xl font-bold text-terracotta-600 sm:text-3xl">
                    100%
                  </p>
                  <p className="mt-1 text-xs text-stone-500">
                    Isolated tenant databases &amp; POPIA consent trails
                  </p>
                </div>
              </div>
            </div>

            {/* Bespoke Interactive-Style Platform Preview */}
            <div className="lg:col-span-6">
              <div className="rounded-3xl border border-stone-200/90 bg-karoo-900 p-5 text-white shadow-2xl">
                <div className="flex items-center justify-between border-b border-stone-800 pb-3.5">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-widest text-terracotta-400">
                      Live Guesthouse Retention Command
                    </p>
                    <p className="mt-0.5 text-sm font-bold text-white">
                      Klein Karoo Boutique Guesthouse
                    </p>
                  </div>
                  <span className="rounded-full bg-emerald-500/15 px-2.5 py-1 text-[11px] font-medium text-emerald-300">
                    6 Workflows Active
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-2 gap-3">
                  <div className="rounded-2xl bg-stone-800/80 p-3.5">
                    <p className="text-[11px] uppercase tracking-wider text-stone-400">
                      Repeat Direct Revenue
                    </p>
                    <p className="mt-1 text-xl font-bold text-white">R48,450</p>
                    <p className="mt-1 text-[11px] text-emerald-400">
                      Transparently attributed &amp; tracked
                    </p>
                  </div>
                  <div className="rounded-2xl bg-stone-800/80 p-3.5">
                    <p className="text-[11px] uppercase tracking-wider text-stone-400">
                      Est. OTA Savings (15%)
                    </p>
                    <p className="mt-1 text-xl font-bold text-terracotta-400">
                      R7,267
                    </p>
                    <p className="mt-1 text-[11px] text-stone-400">
                      Retained in property margin
                    </p>
                  </div>
                </div>

                <div className="mt-4 rounded-2xl bg-stone-800/60 p-4">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-stone-200">
                      Automated Retention Journey
                    </span>
                    <span className="text-winelands-200">POPIA Verified</span>
                  </div>
                  <div className="mt-3 space-y-2.5">
                    {[
                      {
                        day: "Day +2",
                        name: "Post-Stay Thank You & Feedback Request",
                        badge: "Email / WhatsApp",
                      },
                      {
                        day: "Day +30",
                        name: "30-Day Personalised Check-In",
                        badge: "Consent Verified",
                      },
                      {
                        day: "Day +90",
                        name: "Returning Guest Direct Offer + Loyalty Benefit",
                        badge: "10% Direct Benefit",
                      },
                      {
                        day: "Day +180",
                        name: "Six-Month Lapsed Guest Win-Back",
                        badge: "Re-Engagement",
                      },
                    ].map((step) => (
                      <div
                        key={step.day}
                        className="flex items-center justify-between rounded-xl bg-karoo-900/80 px-3 py-2 text-xs"
                      >
                        <div className="flex items-center gap-2.5">
                          <span className="rounded-md bg-winelands-700 px-2 py-0.5 font-mono text-[10px] font-bold text-winelands-100">
                            {step.day}
                          </span>
                          <span className="font-medium text-stone-200">{step.name}</span>
                        </div>
                        <span className="hidden text-[10px] text-terracotta-400 sm:inline">
                          {step.badge}
                        </span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* The Retention Problem vs Solution */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-3xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-600">
            The Hospitality Retention Gap
          </p>
          <h2 className="mt-3 text-3xl font-bold text-karoo-900 sm:text-4xl">
            Stop Paying 15–20% Commission Every Time the Same Guest Returns
          </h2>
          <p className="mt-4 text-base text-stone-600">
            Most independent guesthouses deliver unforgettable stays — yet lose touch
            the moment a guest checks out. When that guest books again six months later,
            they return through an OTA that takes another commission on a customer you
            already earned.
          </p>
        </div>

        <div className="mt-12 grid gap-8 md:grid-cols-2">
          <div className="rounded-2xl border border-red-200/70 bg-white p-7 shadow-card">
            <span className="badge bg-red-50 text-red-700 border border-red-200">
              The Problem Without a Retention System
            </span>
            <ul className="mt-5 space-y-3.5 text-sm text-stone-700">
              {[
                "Guest contact details sit forgotten in spreadsheets, notebooks, or OTA dashboards.",
                "No structured post-stay follow-up to capture feedback or resolve quiet complaints before they hit public review sites.",
                "Repeat visitors re-book via Booking.com or Airbnb because direct booking is never prompted at 30, 90, or 180 days.",
                "International CRM platforms charge steep USD subscriptions and ignore South African POPIA consent realities.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-red-500" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="rounded-2xl border border-winelands-200 bg-winelands-900 p-7 text-white shadow-card">
            <span className="badge bg-winelands-700 text-winelands-100 border border-winelands-600">
              The GuestLoop Hospitality Solution
            </span>
            <ul className="mt-5 space-y-3.5 text-sm text-stone-200">
              {[
                "Dedicated, isolated Guesthouse CRM with stay history, preferences, loyalty points, and duplicate-free profiles.",
                "Internal 6-workflow retention engine that nurtures consented guests at post-stay, 30, 90, and 180 days — plus a global emergency stop switch.",
                "Built-in Direct Booking Enquiry pipeline that clearly separates enquiries from confirmed direct stays with transparent revenue attribution.",
                "Self-hosted open-source stack designed around South African POPIA compliance — zero recurring external CRM licence fees.",
              ].map((item) => (
                <li key={item} className="flex items-start gap-2.5">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-terracotta-400" />
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </div>
        </div>
      </section>

      {/* Core Platform Capabilities */}
      <section className="border-y border-stone-200 bg-white py-20">
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-winelands-700">
              Complete Self-Service Ecosystem
            </p>
            <h2 className="mt-2 text-3xl font-bold text-karoo-900 sm:text-4xl">
              Everything Your Guesthouse Needs to Own Its Guest Relationships
            </h2>
          </div>

          <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                icon: Database,
                title: "Hospitality Guest CRM",
                desc: "Full stay timelines, preferences, CSV/Excel import, email & phone duplicate merging, and POPIA DSAR export & erasure.",
              },
              {
                icon: Layers,
                title: "12 Intelligent Auto-Segments",
                desc: "Instantly target first-timers, frequent travellers, VIPs, corporate guests, 6-month lapsed visitors, plus custom filter rules.",
              },
              {
                icon: Workflow,
                title: "Automated Retention Engine",
                desc: "Six preconfigured hospitality journeys with configurable delays, template personalisation, duplicate guards, and kill switch.",
              },
              {
                icon: MessageSquare,
                title: "Email & WhatsApp Centre",
                desc: "Official WhatsApp Business Cloud API adapter plus built-in manual Click-to-Chat mode and SMTP email campaign history.",
              },
              {
                icon: CalendarCheck2,
                title: "Direct Booking Pipeline",
                desc: "Track enquiries from New to Quotation Sent and Confirmed Booking — never conflating enquiries with confirmed revenue.",
              },
              {
                icon: Award,
                title: "Loyalty & Referral Club",
                desc: "Reward guests automatically at 3 completed stays, issue voucher codes, track redemptions, and incentivise referrals.",
              },
              {
                icon: BarChart3,
                title: "Transparent Attribution",
                desc: "Strictly separates GuestLoop-generated, influenced, and unattributed revenue alongside PDF & CSV management reports.",
              },
              {
                icon: Sparkles,
                title: "AI + Rule-Based Intelligence",
                desc: "Optional AI API layer backed by deterministic RFM scoring, complaint theme clustering, and monthly management summaries.",
              },
              {
                icon: Building2,
                title: "Multi-Property Governance",
                desc: "Each accommodation business receives its own secure, isolated login with 5 hospitality staff roles and audit logs.",
              },
            ].map((card) => {
              const Icon = card.icon;
              return (
                <div
                  key={card.title}
                  className="rounded-2xl border border-stone-200/80 bg-ivory-50 p-6 transition hover:border-winelands-300 hover:bg-white hover:shadow-soft"
                >
                  <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-winelands-700 text-white">
                    <Icon className="h-5 w-5" />
                  </div>
                  <h3 className="mt-4 text-lg font-bold text-karoo-900">
                    {card.title}
                  </h3>
                  <p className="mt-2 text-sm leading-relaxed text-stone-600">
                    {card.desc}
                  </p>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Pricing Packages Preview */}
      <section className="mx-auto max-w-7xl px-4 py-20 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-600">
            Transparent South African Pricing
          </p>
          <h2 className="mt-2 text-3xl font-bold text-karoo-900 sm:text-4xl">
            Retention Packages Built for Independent Properties
          </h2>
          <p className="mt-3 text-sm text-stone-600">
            Just two direct repeat bookings a month typically cover your entire
            GuestLoop subscription through saved OTA commissions alone.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-3">
          {[
            {
              name: "Starter",
              price: "R2,500",
              desc: "Ideal for B&Bs, self-catering cottages, and boutique guesthouses starting structured retention.",
              features: [
                "Isolated Guesthouse CRM & Duplicate Merge",
                "CSV/Excel Guest Import & Export",
                "12 Intelligent Auto-Segments",
                "Post-Stay & 30-Day Automated Workflows",
                "Email Templates & WhatsApp Click-to-Chat",
                "Direct Booking Enquiry Tracker",
              ],
              featured: false,
            },
            {
              name: "Growth",
              price: "R4,500",
              desc: "Our most popular package for established guesthouses & boutique lodges scaling direct repeat stays.",
              features: [
                "Everything in Starter",
                "All 6 Automated Guest Retention Workflows",
                "Full Loyalty & Referral Club + Vouchers",
                "Customer Feedback & Complaint Alerts",
                "AI + Rule-Based Customer Intelligence",
                "Transparent Revenue Attribution & PDF/CSV Reports",
              ],
              featured: true,
            },
            {
              name: "Premium",
              price: "R7,500",
              desc: "Designed for multi-room boutique hotels, resorts, safari lodges, and hospitality collections.",
              features: [
                "Everything in Growth",
                "Official WhatsApp Business Cloud API Layer",
                "Optional External AI API Integration",
                "Up to 30 Staff Accounts with Granular RBAC",
                "Custom POPIA DPA & Quarterly Strategy Review",
                "Priority Onboarding & PMS Adapter Readiness",
              ],
              featured: false,
            },
          ].map((pkg) => (
            <div
              key={pkg.name}
              className={`flex flex-col rounded-3xl p-8 ${
                pkg.featured
                  ? "border-2 border-winelands-700 bg-karoo-900 text-white shadow-xl"
                  : "border border-stone-200 bg-white text-karoo-900 shadow-card"
              }`}
            >
              <div className="flex items-center justify-between">
                <h3 className="font-serif text-2xl font-bold">{pkg.name}</h3>
                {pkg.featured && (
                  <span className="rounded-full bg-terracotta-500 px-3 py-1 text-[11px] font-semibold uppercase tracking-wider text-white">
                    Most Popular
                  </span>
                )}
              </div>
              <p className="mt-4">
                <span className="text-4xl font-bold tracking-tight">{pkg.price}</span>
                <span
                  className={`text-sm ${pkg.featured ? "text-stone-300" : "text-stone-500"}`}
                >
                  {" "}
                  / month
                </span>
              </p>
              <p
                className={`mt-3 text-sm ${pkg.featured ? "text-stone-300" : "text-stone-600"}`}
              >
                {pkg.desc}
              </p>
              <ul className="mt-6 flex-1 space-y-3 text-sm">
                {pkg.features.map((f) => (
                  <li key={f} className="flex items-start gap-2.5">
                    <Check
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        pkg.featured ? "text-terracotta-400" : "text-winelands-700"
                      }`}
                    />
                    <span>{f}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/contact#consultation"
                className={`mt-8 w-full ${
                  pkg.featured ? "btn-accent" : "btn-primary"
                }`}
              >
                Get Started with {pkg.name}
              </Link>
            </div>
          ))}
        </div>
      </section>

      {/* Bottom CTA */}
      <section className="bg-winelands-800 py-16 text-white">
        <div className="mx-auto flex max-w-7xl flex-col items-center justify-between gap-8 px-4 sm:px-6 lg:flex-row lg:px-8">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-terracotta-400">
              <RefreshCcw className="h-3.5 w-3.5" /> Ready to Own Your Repeat Bookings?
            </div>
            <h2 className="mt-2 text-3xl font-bold">
              See How GuestLoop Turns Past Stays Into Predictable Direct Revenue
            </h2>
            <p className="mt-2 text-sm text-winelands-100">
              Book a 20-minute consultation or sign in to our live demo portal with three
              pre-loaded South African properties.
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <Link href="/contact#consultation" className="btn-accent px-6 py-3">
              Book a Consultation
            </Link>
            <Link
              href="/login"
              className="inline-flex items-center justify-center rounded-xl border border-white/30 px-6 py-3 text-sm font-semibold text-white transition hover:bg-white/10"
            >
              Try Live Demo
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
