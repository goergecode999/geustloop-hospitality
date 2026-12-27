import { PublicShell } from "@/components/PublicShell";

export default function TermsPage() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-600">
          Legal Agreement
        </p>
        <h1 className="mt-3 font-serif text-4xl font-bold text-karoo-900">
          Terms &amp; Conditions
        </h1>
        <p className="mt-3 text-sm text-stone-500">
          GuestLoop Hospitality Solutions (Pty) Ltd — Republic of South Africa
        </p>

        <div className="mt-8 space-y-6 rounded-3xl border border-stone-200 bg-white p-8 text-sm leading-relaxed text-stone-700">
          <div>
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              1. Service Scope &amp; Multi-Tenant Isolation
            </h2>
            <p className="mt-2">
              GuestLoop provides each subscribing accommodation establishment with a
              logically isolated guesthouse CRM, segmentation, communication centre,
              automated retention workflow engine, direct booking enquiry pipeline,
              loyalty module, and reporting portal. Establishments are strictly prohibited
              from attempting to access another tenant&apos;s guest records.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              2. POPIA Responsibilities &amp; Lawful Communication
            </h2>
            <p className="mt-2">
              Client establishments warrant that they will only send marketing
              communications to guests who have granted valid, documented opt-in consent
              under POPIA, and will honour all opt-out and deletion requests promptly.
              GuestLoop enforces technical consent guards and reserves the right to
              activate its global outbound kill switch if abuse is detected.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              3. Subscriptions, Invoicing &amp; Transparent Attribution
            </h2>
            <p className="mt-2">
              Monthly service packages (Starter R2,500, Growth R4,500, Premium R7,500, or
              customised enterprise fees) are billed monthly in South African Rand (ZAR)
              with downloadable tax invoices. Revenue attribution and OTA savings figures
              are reporting estimates based strictly on confirmed bookings and property
              commission benchmarks; GuestLoop does not guarantee guest booking behaviour.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              4. Acceptable Use of WhatsApp &amp; Email Channels
            </h2>
            <p className="mt-2">
              WhatsApp communication operates exclusively via the official Meta WhatsApp
              Business Platform Cloud API (when credentials are provided) or manual
              staff-initiated Click-to-Chat links. Unofficial scraping or automated
              spamming is strictly prohibited.
            </p>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
