import Link from "next/link";
import {
  Database,
  Layers,
  MessageSquare,
  Workflow,
  CalendarCheck2,
  Award,
  BarChart3,
  Sparkles,
} from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

export default function ServicesPage() {
  const modules = [
    {
      icon: Database,
      title: "Hospitality Guest CRM & Duplicate Hygiene",
      points: [
        "Stores full guest profiles, booking dates, nights, accommodation types, booking references, booking channels, values, dietary notes, preferences, and relationship history.",
        "Imports historical guest lists from CSV or Excel with automatic email & South African telephone duplicate detection and one-click record merging.",
        "POPIA Data Subject Access Request (DSAR) JSON export, profile correction, archiving, and retention-compliant anonymisation or deletion.",
      ],
    },
    {
      icon: Layers,
      title: "Intelligent Guest Segmentation",
      points: [
        "12 automated system segments including First-Time, Returning, Frequent Travellers, Business, Holiday, Family, Corporate, VIP, Inactive (90d/180d/365d), and Opted-Out guests.",
        "Visual custom segment filter builder (e.g., stayed before + >= 2 nights + valid marketing consent + inactive 6 months).",
      ],
    },
    {
      icon: MessageSquare,
      title: "Multi-Channel Communication Centre",
      points: [
        "Email template personalisation, scheduled segmented campaigns, delivery history, and one-click POPIA unsubscribe handling.",
        "Official WhatsApp Business Platform Cloud API integration layer plus compliant Manual Click-to-Chat mode with pre-filled templates and conversation logging.",
        "Internal notifications, staff tasks, follow-up reminders, customer notes, and activity logs.",
      ],
    },
    {
      icon: Workflow,
      title: "Automated Guest Retention Engine (6 Workflows)",
      points: [
        "Workflow 1: Post-Stay Follow-Up | Workflow 2: 30-Day Follow-Up | Workflow 3: 90-Day Returning Guest Campaign",
        "Workflow 4: Six-Month Re-Engagement | Workflow 5: Customer Feedback & Negative Alert | Workflow 6: Direct Booking Conversion",
        "Configurable wait periods, duplicate message guards, and a global emergency marketing kill switch.",
      ],
    },
    {
      icon: CalendarCheck2,
      title: "Direct Booking Enquiry Management",
      points: [
        "Tracks enquiries separately from confirmed bookings across 7 clear pipeline stages.",
        "Assigns enquiries to staff, tracks quoted prices, and creates confirmed booking & loyalty points only upon real confirmation.",
        "Extensible adapter architecture prepared for future authorised PMS and channel manager integrations.",
      ],
    },
    {
      icon: Award,
      title: "Loyalty & Referral Programmes",
      points: [
        "Customisable returning guest discounts, 3-stay milestone rewards, VIP benefits, referral bonuses, corporate traveller benefits, and seasonal offers.",
        "Full voucher lifecycle tracking: Issued, Redeemed, and Expired rewards.",
      ],
    },
    {
      icon: BarChart3,
      title: "Analytics, Reporting & Transparent Attribution",
      points: [
        "Monthly, quarterly, and annual dashboards with PDF and CSV downloads.",
        "Strictly separates GuestLoop-generated revenue, campaign-influenced revenue, and unattributed revenue alongside transparent OTA commission savings.",
      ],
    },
    {
      icon: Sparkles,
      title: "AI Customer Intelligence + Deterministic Fallback",
      points: [
        "Identifies likely returning guests, inactive cohorts, complaint themes, optimal send timing, and monthly management summaries.",
        "Connects optionally to an AI API while operating seamlessly with zero paid AI subscriptions via rule-based RFM analytics.",
      ],
    },
  ];

  return (
    <PublicShell>
      <section className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="max-w-3xl">
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-600">
            Platform Modules &amp; Consultancy Services
          </p>
          <h1 className="mt-3 text-4xl font-bold text-karoo-900 sm:text-5xl">
            Purpose-Built Hospitality Retention Technology
          </h1>
          <p className="mt-4 text-base text-stone-600">
            Every module inside GuestLoop is engineered specifically for accommodation
            businesses — replacing fragmented spreadsheets and expensive external CRM
            subscriptions with one cohesive platform.
          </p>
        </div>

        <div className="mt-12 grid gap-6 md:grid-cols-2">
          {modules.map((m) => {
            const Icon = m.icon;
            return (
              <div key={m.title} className="card-surface p-7">
                <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-winelands-700 text-white">
                  <Icon className="h-5 w-5" />
                </div>
                <h2 className="mt-4 font-serif text-2xl font-bold text-karoo-900">
                  {m.title}
                </h2>
                <ul className="mt-4 space-y-2.5 text-sm text-stone-600">
                  {m.points.map((pt) => (
                    <li key={pt} className="leading-relaxed">
                      • {pt}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>

        <div className="mt-12 rounded-3xl bg-karoo-900 p-8 text-white sm:p-10">
          <h2 className="font-serif text-3xl font-bold">
            Need Onboarding &amp; Data Migration Support?
          </h2>
          <p className="mt-3 max-w-2xl text-sm text-stone-300">
            Our South African retention specialists assist with CSV/Excel guest database
            cleansing, POPIA consent notices, workflow customisation, and staff training.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/contact#consultation" className="btn-accent">
              Schedule an Onboarding Call
            </Link>
            <Link href="/pricing" className="btn-secondary">
              View Monthly Packages
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
