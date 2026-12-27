import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

export default function PrivacyPolicyPage() {
  return (
    <PublicShell>
      <section className="mx-auto max-w-4xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="inline-flex items-center gap-2 rounded-full border border-winelands-200 bg-winelands-50 px-3.5 py-1 text-xs font-semibold text-winelands-800">
          <ShieldCheck className="h-3.5 w-3.5" />
          POPIA Act 4 of 2013 Compliance Policy
        </div>
        <h1 className="mt-4 font-serif text-4xl font-bold text-karoo-900">
          Privacy Policy &amp; Data Protection Notice
        </h1>
        <p className="mt-3 text-sm text-stone-500">
          Information Officer Contact: privacy@guestloop.co.za | South Africa
        </p>

        <div className="mt-8 space-y-6 rounded-3xl border border-stone-200 bg-white p-8 text-sm leading-relaxed text-stone-700">
          <div>
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              1. Responsible Party vs Authorised Operator Role
            </h2>
            <p className="mt-2">
              Under South Africa&apos;s Protection of Personal Information Act 4 of 2013
              (POPIA), each accommodation establishment using GuestLoop Hospitality
              Solutions acts as the <strong>Responsible Party</strong> for its guest
              personal information. GuestLoop Hospitality Solutions (Pty) Ltd acts as an{" "}
              <strong>Operator</strong> processing guest records strictly on documented
              instructions and within isolated tenant databases governed by an explicit
              Data Processing Agreement (DPA).
            </p>
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              2. Consent &amp; Direct Marketing Safeguards
            </h2>
            <p className="mt-2">
              GuestLoop never assumes that historical booking records imply consent to
              direct electronic marketing. Every guest profile maintains a verifiable
              consent status (<code>OPTED_IN</code>, <code>OPTED_OUT</code>, or{" "}
              <code>UNKNOWN</code>) together with an immutable consent ledger recording
              when, how, and by whom consent was captured or withdrawn. Outbound marketing
              workflows automatically suppress any guest without verified opt-in.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              3. Data Subject Rights (Sections 11, 23, 24 &amp; 24 POPIA)
            </h2>
            <p className="mt-2">
              Guests have the right to object to direct marketing, unsubscribe instantly
              via one-click links, request access to their stored personal data (DSAR
              export), request correction of inaccurate details, and request secure
              anonymisation or deletion of their personal data in accordance with
              applicable retention laws.
            </p>
          </div>
          <div>
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              4. Technical &amp; Organisational Security Measures
            </h2>
            <p className="mt-2">
              We enforce strict logical multi-tenant separation, bcrypt password hashing,
              signed HTTP-only revocable sessions, role-based access control (RBAC), full
              audit trails, encryption in transit (TLS/HTTPS), and automated encrypted
              PostgreSQL database backups.
            </p>
          </div>
          <div className="pt-2">
            <Link href="/unsubscribe" className="font-semibold text-winelands-700 underline">
              Manage Guest Unsubscribe Preferences →
            </Link>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
