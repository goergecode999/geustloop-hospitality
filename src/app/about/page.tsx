import Link from "next/link";
import { ShieldCheck, Compass, HeartHandshake, Lock } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

export default function AboutPage() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-5xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-600">
          About GuestLoop Hospitality Solutions
        </p>
        <h1 className="mt-3 text-4xl font-bold text-karoo-900 sm:text-5xl">
          Built in South Africa to Give Independent Hospitality Owners Control of Their
          Guest Relationships
        </h1>
        <p className="mt-6 text-lg leading-relaxed text-stone-600">
          GuestLoop Hospitality Solutions operates as both a dedicated hospitality
          customer-retention consultancy and a self-hosted CRM software provider. We
          believe guesthouses, boutique hotels, B&amp;Bs, safari lodges, self-catering
          retreats, resorts, and corporate accommodation providers should never have to
          rent back access to their own previous guests through high-commission platforms
          or expensive foreign USD software subscriptions.
        </p>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {[
            {
              icon: Compass,
              title: "Our Mission",
              body: "Turning One-Time Guests Into Lifelong Customers through respectful, consent-driven hospitality communication, transparent direct booking attribution, and practical retention workflows.",
            },
            {
              icon: HeartHandshake,
              title: "Consultancy + Self-Service Portal",
              body: "Every client property receives its own private, isolated Guesthouse Client Portal backed by GuestLoop's administrative oversight, onboarding support, and monthly retention reviews.",
            },
            {
              icon: Lock,
              title: "Open-Source & Independently Owned",
              body: "Built on PostgreSQL, Prisma, Next.js, Node.js, and self-hosted infrastructure. Zero lock-in to external paid CRM platforms or mandatory AI fees.",
            },
            {
              icon: ShieldCheck,
              title: "POPIA-First Engineering",
              body: "Designed from day one around South Africa's Protection of Personal Information Act (Act 4 of 2013), distinguishing each guesthouse as Responsible Party and GuestLoop as authorised Operator.",
            },
          ].map((item) => {
            const Icon = item.icon;
            return (
              <div key={item.title} className="card-surface p-7">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-winelands-700 text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 font-serif text-2xl font-bold text-karoo-900">
                  {item.title}
                </h2>
                <p className="mt-2 text-sm leading-relaxed text-stone-600">
                  {item.body}
                </p>
              </div>
            );
          })}
        </div>

        <div className="mt-12 flex flex-wrap gap-4">
          <Link href="/services" className="btn-primary">
            Explore Services
          </Link>
          <Link href="/contact#consultation" className="btn-secondary">
            Book a Consultation
          </Link>
        </div>
      </section>
    </PublicShell>
  );
}
