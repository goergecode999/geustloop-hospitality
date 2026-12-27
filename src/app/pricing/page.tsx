import Link from "next/link";
import { Check } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

export default function PricingPage() {
  const packages = [
    {
      name: "Starter",
      price: "R2,500",
      subtitle: "Essential CRM & direct repeat booking foundation for B&Bs and guesthouses.",
      items: [
        "Up to 1,500 guest profiles & 3 staff logins",
        "CSV & Excel guest import + duplicate merge",
        "12 intelligent auto-segments + custom segments",
        "Post-Stay, 30-Day & Feedback workflows",
        "Email templates & WhatsApp Click-to-Chat mode",
        "Direct booking enquiry pipeline & CSV reports",
      ],
    },
    {
      name: "Growth",
      price: "R4,500",
      subtitle: "Complete automated retention, loyalty club & transparent attribution.",
      popular: true,
      items: [
        "Up to 5,000 guest profiles & 10 staff logins",
        "All 6 preconfigured automated retention workflows",
        "Loyalty & referral programme + voucher redemption",
        "Negative feedback alerts & management recovery tasks",
        "Rule-based AI Customer Intelligence & RFM scoring",
        "Monthly/Quarterly/Annual PDF & CSV attribution reports",
      ],
    },
    {
      name: "Premium",
      price: "R7,500",
      subtitle: "For boutique hotels, safari lodges, resorts & multi-property operators.",
      items: [
        "Up to 25,000 guest profiles & 30 staff logins",
        "Official WhatsApp Business Cloud API integration",
        "Optional external AI API intelligence enhancement",
        "Priority guesthouse retention consultancy reviews",
        "Custom POPIA DPA & quarterly data hygiene audit",
        "Dedicated onboarding & future PMS adapter setup",
      ],
    },
  ];

  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-600">
            Monthly Service Packages (ZAR)
          </p>
          <h1 className="mt-3 text-4xl font-bold text-karoo-900 sm:text-5xl">
            Simple, Predictable Pricing
          </h1>
          <p className="mt-4 text-base text-stone-600">
            All packages run on GuestLoop&apos;s self-hosted open-source architecture with
            manual EFT invoicing — no hidden third-party CRM markups.
          </p>
        </div>

        <div className="mt-12 grid gap-8 lg:grid-cols-3">
          {packages.map((p) => (
            <div
              key={p.name}
              className={`flex flex-col rounded-3xl p-8 ${
                p.popular
                  ? "border-2 border-winelands-700 bg-karoo-900 text-white shadow-xl"
                  : "border border-stone-200 bg-white text-karoo-900 shadow-card"
              }`}
            >
              <h2 className="font-serif text-2xl font-bold">{p.name}</h2>
              <p className="mt-4">
                <span className="text-4xl font-bold">{p.price}</span>
                <span className={`text-sm ${p.popular ? "text-stone-300" : "text-stone-500"}`}>
                  {" "}
                  / month (excl. VAT)
                </span>
              </p>
              <p className={`mt-3 text-sm ${p.popular ? "text-stone-300" : "text-stone-600"}`}>
                {p.subtitle}
              </p>
              <ul className="mt-6 flex-1 space-y-3 text-sm">
                {p.items.map((i) => (
                  <li key={i} className="flex items-start gap-2.5">
                    <Check
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        p.popular ? "text-terracotta-400" : "text-winelands-700"
                      }`}
                    />
                    <span>{i}</span>
                  </li>
                ))}
              </ul>
              <Link
                href="/contact#consultation"
                className={`mt-8 w-full ${p.popular ? "btn-accent" : "btn-primary"}`}
              >
                Select {p.name} Package
              </Link>
            </div>
          ))}
        </div>
      </section>
    </PublicShell>
  );
}
