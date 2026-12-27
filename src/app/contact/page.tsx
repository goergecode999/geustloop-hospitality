"use client";

import { useState } from "react";
import { CheckCircle2, Mail, MapPin, Phone, ShieldCheck } from "lucide-react";
import { PublicShell } from "@/components/PublicShell";

export default function ContactPage() {
  const [form, setForm] = useState({
    businessName: "",
    contactName: "",
    email: "",
    phone: "",
    propertyType: "GUESTHOUSE",
    roomCount: "8",
    message: "",
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setSuccess("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/public/consultations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          ...form,
          roomCount: form.roomCount ? Number(form.roomCount) : undefined,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Could not submit request. Please check your details.");
      } else {
        setSuccess(data.message);
        setForm({
          businessName: "",
          contactName: "",
          email: "",
          phone: "",
          propertyType: "GUESTHOUSE",
          roomCount: "8",
          message: "",
        });
      }
    } catch {
      setError("Network error while submitting consultation request.");
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PublicShell>
      <section id="consultation" className="mx-auto max-w-7xl px-4 py-16 sm:px-6 lg:px-8">
        <div className="grid gap-12 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-xs font-semibold uppercase tracking-[0.2em] text-terracotta-600">
              Book a Consultation
            </p>
            <h1 className="mt-3 text-4xl font-bold text-karoo-900">
              Let&apos;s Build Your Direct Repeat Guest Engine
            </h1>
            <p className="mt-4 text-sm leading-relaxed text-stone-600">
              Tell us about your guesthouse, boutique hotel, B&amp;B, lodge, or resort.
              We&apos;ll walk you through a live demonstration of GuestLoop&apos;s CRM,
              POPIA consent management, automated retention workflows, and transparent
              revenue attribution.
            </p>

            <div className="mt-8 space-y-4">
              <div className="flex items-start gap-3">
                <Mail className="mt-0.5 h-5 w-5 text-winelands-700" />
                <div>
                  <p className="text-sm font-semibold text-karoo-900">Email</p>
                  <p className="text-sm text-stone-600">hello@guestloop.co.za</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <Phone className="mt-0.5 h-5 w-5 text-winelands-700" />
                <div>
                  <p className="text-sm font-semibold text-karoo-900">Telephone</p>
                  <p className="text-sm text-stone-600">+27 21 813 4200</p>
                </div>
              </div>
              <div className="flex items-start gap-3">
                <MapPin className="mt-0.5 h-5 w-5 text-winelands-700" />
                <div>
                  <p className="text-sm font-semibold text-karoo-900">Operating Region</p>
                  <p className="text-sm text-stone-600">
                    South Africa — Western Cape, KwaZulu-Natal, Gauteng, Mpumalanga &amp;
                    Nationwide
                  </p>
                </div>
              </div>
              <div className="flex items-start gap-3 rounded-2xl border border-winelands-200 bg-winelands-50 p-4">
                <ShieldCheck className="mt-0.5 h-5 w-5 shrink-0 text-winelands-700" />
                <p className="text-xs leading-relaxed text-winelands-900">
                  Your enquiry is handled strictly under POPIA. We never share or sell
                  establishment contact details.
                </p>
              </div>
            </div>
          </div>

          <div className="lg:col-span-7">
            <form onSubmit={handleSubmit} className="card-surface p-7 sm:p-9">
              <h2 className="font-serif text-2xl font-bold text-karoo-900">
                Request a Live Platform Consultation
              </h2>
              <p className="mt-1 text-sm text-stone-500">
                Consultation requests are recorded directly inside our GuestLoop Admin
                Control Centre.
              </p>

              {error && (
                <div className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                  {error}
                </div>
              )}
              {success && (
                <div className="mt-4 flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
                  <CheckCircle2 className="h-5 w-5 shrink-0" />
                  <span>{success}</span>
                </div>
              )}

              <div className="mt-6 grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                    Establishment Name *
                  </label>
                  <input
                    required
                    value={form.businessName}
                    onChange={(e) => setForm({ ...form, businessName: e.target.value })}
                    placeholder="e.g., Knysna Forest Lodge"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                    Your Full Name *
                  </label>
                  <input
                    required
                    value={form.contactName}
                    onChange={(e) => setForm({ ...form, contactName: e.target.value })}
                    placeholder="e.g., Sarah van Niekerk"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                    Email Address *
                  </label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    placeholder="owner@yourguesthouse.co.za"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                    Telephone / WhatsApp
                  </label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    placeholder="+27 82 000 0000"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                    Accommodation Type
                  </label>
                  <select
                    value={form.propertyType}
                    onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
                    className="input-field"
                  >
                    <option value="GUESTHOUSE">Guesthouse</option>
                    <option value="BOUTIQUE_HOTEL">Boutique Hotel</option>
                    <option value="BNB">Bed &amp; Breakfast</option>
                    <option value="SAFARI_LODGE">Safari Lodge</option>
                    <option value="SELF_CATERING">Self-Catering Accommodation</option>
                    <option value="RESORT">Resort</option>
                    <option value="CORPORATE_ACCOMMODATION">Corporate Accommodation</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                    Number of Rooms / Units
                  </label>
                  <input
                    type="number"
                    min={1}
                    max={500}
                    value={form.roomCount}
                    onChange={(e) => setForm({ ...form, roomCount: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="mt-4">
                <label className="mb-1.5 block text-xs font-semibold text-stone-700">
                  How can we help improve your repeat bookings?
                </label>
                <textarea
                  rows={4}
                  value={form.message}
                  onChange={(e) => setForm({ ...form, message: e.target.value })}
                  placeholder="Share your current booking channels, approximate previous guest database size, or preferred package..."
                  className="input-field"
                />
              </div>

              <button
                type="submit"
                disabled={submitting}
                className="btn-primary mt-6 w-full py-3"
              >
                {submitting ? "Submitting Consultation Request..." : "Book My Consultation"}
              </button>
            </form>
          </div>
        </div>
      </section>
    </PublicShell>
  );
}
