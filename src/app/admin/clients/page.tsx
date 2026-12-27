"use client";

import { useEffect, useState } from "react";
import { Plus, X, CheckCircle2, PauseCircle, PlayCircle, Eye } from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatDateZA, formatZar, PROPERTY_TYPE_LABELS } from "@/lib/format";

export default function AdminClientsPage() {
  const [clients, setClients] = useState<any[]>([]);
  const [plans, setPlans] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showCreate, setShowCreate] = useState(false);
  const [inspected, setInspected] = useState<any | null>(null);
  const [feedbackMsg, setFeedbackMsg] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const [form, setForm] = useState({
    name: "",
    propertyType: "GUESTHOUSE",
    email: "",
    phone: "",
    city: "",
    province: "Western Cape",
    ownerFullName: "",
    ownerEmail: "",
    ownerPassword: "Guesthouse2026!",
    planCode: "GROWTH",
    defaultOtaCommissionPct: "15",
  });

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/clients");
    const data = await res.json();
    setClients(data.clients || []);
    setPlans(data.plans || []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    setFeedbackMsg("");
    const res = await fetch("/api/admin/clients", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...form,
        defaultOtaCommissionPct: Number(form.defaultOtaCommissionPct),
      }),
    });
    const data = await res.json();
    setSubmitting(false);
    if (!res.ok) {
      setFeedbackMsg(data.error || "Failed to register client");
      return;
    }
    setShowCreate(false);
    setFeedbackMsg(`Registered "${form.name}" with isolated guesthouse portal & 6 retention workflows.`);
    setForm({
      name: "",
      propertyType: "GUESTHOUSE",
      email: "",
      phone: "",
      city: "",
      province: "Western Cape",
      ownerFullName: "",
      ownerEmail: "",
      ownerPassword: "Guesthouse2026!",
      planCode: "GROWTH",
      defaultOtaCommissionPct: "15",
    });
    await load();
  }

  async function toggleStatus(id: string, currentStatus: string) {
    const nextStatus = currentStatus === "ACTIVE" ? "SUSPENDED" : "ACTIVE";
    await fetch(`/api/admin/clients/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: nextStatus }),
    });
    await load();
  }

  async function inspectClient(id: string) {
    const res = await fetch(`/api/admin/clients/${id}`);
    const data = await res.json();
    setInspected(data);
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            Client Guesthouse Accounts
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Register accommodation establishments, manage onboarding, suspend/activate accounts, and inspect client performance.
          </p>
        </div>
        <button type="button" onClick={() => setShowCreate(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Register Guesthouse
        </button>
      </div>

      {feedbackMsg && (
        <div className="rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          {feedbackMsg}
        </div>
      )}

      {loading ? (
        <div className="py-12 text-center text-sm text-stone-500">Loading clients...</div>
      ) : (
        <div className="grid gap-5">
          {clients.map((c) => (
            <div key={c.id} className="card-surface p-6">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div>
                  <div className="flex flex-wrap items-center gap-2.5">
                    <h2 className="font-serif text-xl font-bold text-karoo-900">
                      {c.name}
                    </h2>
                    <StatusBadge status={c.status} />
                    {c.outboundMarketingPaused && (
                      <StatusBadge status="BLOCKED_KILL_SWITCH" label="Outbound Paused" />
                    )}
                  </div>
                  <p className="mt-1 text-xs text-stone-500">
                    {PROPERTY_TYPE_LABELS[c.propertyType] || c.propertyType} • {c.city || "South Africa"} • {c.email}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => inspectClient(c.id)}
                    className="btn-secondary py-1.5 text-xs"
                  >
                    <Eye className="h-3.5 w-3.5" /> Inspect Performance &amp; POPIA
                  </button>
                  <button
                    type="button"
                    onClick={() => toggleStatus(c.id, c.status)}
                    className={`py-1.5 text-xs ${
                      c.status === "ACTIVE" ? "btn-secondary text-red-700" : "btn-primary"
                    }`}
                  >
                    {c.status === "ACTIVE" ? (
                      <>
                        <PauseCircle className="h-3.5 w-3.5" /> Suspend Account
                      </>
                    ) : (
                      <>
                        <PlayCircle className="h-3.5 w-3.5" /> Activate Account
                      </>
                    )}
                  </button>
                </div>
              </div>

              <div className="mt-5 grid gap-4 border-t border-stone-100 pt-4 sm:grid-cols-4">
                <div>
                  <p className="text-[11px] font-semibold uppercase text-stone-400">
                    Subscription Plan
                  </p>
                  <p className="mt-1 text-sm font-bold text-karoo-900">
                    {c.subscription?.plan?.name || "Unassigned"} —{" "}
                    {formatZar(
                      c.subscription?.customMonthlyFeeZar ??
                        c.subscription?.plan?.monthlyFeeZar ??
                        0
                    )}
                    /mo
                  </p>
                  <p className="text-xs text-stone-500">
                    Renews {formatDateZA(c.subscription?.contractRenewalDate)}
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-stone-400">
                    Tenant Database Metrics
                  </p>
                  <p className="mt-1 text-sm font-semibold text-karoo-900">
                    {c._count.guests} Guests • {c._count.bookings} Stays
                  </p>
                  <p className="text-xs text-stone-500">
                    {c._count.campaigns} Campaigns • {c._count.bookingEnquiries} Enquiries
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-stone-400">
                    POPIA DPA Status
                  </p>
                  <p className="mt-1 flex items-center gap-1.5 text-sm font-medium text-emerald-700">
                    <CheckCircle2 className="h-4 w-4" />
                    {c.dpaAcceptedAt ? `Signed ${formatDateZA(c.dpaAcceptedAt)}` : "Pending Signature"}
                  </p>
                  <p className="text-xs text-stone-500">
                    Retention: {c.dataRetentionDays} days
                  </p>
                </div>
                <div>
                  <p className="text-[11px] font-semibold uppercase text-stone-400">
                    Primary Owner Login
                  </p>
                  <p className="mt-1 text-sm font-medium text-karoo-900">
                    {c.users.find((u: any) => u.role === "OWNER")?.fullName || "Owner"}
                  </p>
                  <p className="truncate text-xs text-stone-500">
                    {c.users.find((u: any) => u.role === "OWNER")?.email}
                  </p>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Register New Client Modal */}
      {showCreate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h2 className="font-serif text-2xl font-bold text-karoo-900">
                Register New Accommodation Business
              </h2>
              <button type="button" onClick={() => setShowCreate(false)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <form onSubmit={handleCreate} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Establishment Name *</label>
                  <input
                    required
                    value={form.name}
                    onChange={(e) => setForm({ ...form, name: e.target.value })}
                    placeholder="e.g., Franschhoek Manor Guesthouse"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Property Type</label>
                  <select
                    value={form.propertyType}
                    onChange={(e) => setForm({ ...form, propertyType: e.target.value })}
                    className="input-field"
                  >
                    {Object.entries(PROPERTY_TYPE_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Property Email *</label>
                  <input
                    required
                    type="email"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Telephone</label>
                  <input
                    value={form.phone}
                    onChange={(e) => setForm({ ...form, phone: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">City</label>
                  <input
                    value={form.city}
                    onChange={(e) => setForm({ ...form, city: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Province</label>
                  <input
                    value={form.province}
                    onChange={(e) => setForm({ ...form, province: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="border-t border-stone-200 pt-4">
                <p className="mb-3 text-xs font-bold uppercase tracking-wider text-winelands-700">
                  Guesthouse Owner Portal Login
                </p>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Owner Full Name *</label>
                    <input
                      required
                      value={form.ownerFullName}
                      onChange={(e) => setForm({ ...form, ownerFullName: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Owner Login Email *</label>
                    <input
                      required
                      type="email"
                      value={form.ownerEmail}
                      onChange={(e) => setForm({ ...form, ownerEmail: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Initial Password *</label>
                    <input
                      required
                      minLength={8}
                      value={form.ownerPassword}
                      onChange={(e) => setForm({ ...form, ownerPassword: e.target.value })}
                      className="input-field"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs font-semibold">Service Package</label>
                    <select
                      value={form.planCode}
                      onChange={(e) => setForm({ ...form, planCode: e.target.value })}
                      className="input-field"
                    >
                      {plans.map((p) => (
                        <option key={p.code} value={p.code}>
                          {p.name} ({formatZar(p.monthlyFeeZar)}/mo)
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-4">
                <button
                  type="button"
                  onClick={() => setShowCreate(false)}
                  className="btn-secondary"
                >
                  Cancel
                </button>
                <button type="submit" disabled={submitting} className="btn-primary">
                  {submitting ? "Provisioning Tenant..." : "Create Isolated Guesthouse Account"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Client Inspection Drawer */}
      {inspected && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="h-full w-full max-w-xl overflow-y-auto bg-white p-7 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-karoo-900">
                  {inspected.client.name}
                </h2>
                <p className="text-xs text-stone-500">Client Performance &amp; POPIA Audit</p>
              </div>
              <button type="button" onClick={() => setInspected(null)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>

            <div className="mt-5 grid grid-cols-2 gap-3">
              <div className="rounded-xl bg-ivory-50 p-3.5">
                <p className="text-xs text-stone-500">Repeat Booking Revenue</p>
                <p className="mt-1 text-lg font-bold text-winelands-700">
                  {formatZar(inspected.performance.kpis.repeatBookingRevenueZar)}
                </p>
              </div>
              <div className="rounded-xl bg-ivory-50 p-3.5">
                <p className="text-xs text-stone-500">Est. OTA Savings</p>
                <p className="mt-1 text-lg font-bold text-terracotta-600">
                  {formatZar(inspected.performance.kpis.estimatedOtaSavingsZar)}
                </p>
              </div>
              <div className="rounded-xl bg-ivory-50 p-3.5">
                <p className="text-xs text-stone-500">GuestLoop Generated Bookings</p>
                <p className="mt-1 text-base font-bold text-karoo-900">
                  {inspected.performance.attribution.generatedByGuestLoop.bookings} (
                  {formatZar(inspected.performance.attribution.generatedByGuestLoop.revenueZar)})
                </p>
              </div>
              <div className="rounded-xl bg-ivory-50 p-3.5">
                <p className="text-xs text-stone-500">Retention Rate</p>
                <p className="mt-1 text-base font-bold text-karoo-900">
                  {inspected.performance.kpis.customerRetentionRatePct}%
                </p>
              </div>
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Client Staff Accounts ({inspected.client.users.length})
              </h3>
              <div className="mt-2 space-y-2">
                {inspected.client.users.map((u: any) => (
                  <div
                    key={u.id}
                    className="flex items-center justify-between rounded-xl border border-stone-200 px-3.5 py-2.5 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-karoo-900">{u.fullName}</p>
                      <p className="text-stone-500">{u.email}</p>
                    </div>
                    <StatusBadge status={u.role} />
                  </div>
                ))}
              </div>
            </div>

            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Configured POPIA Data Processing Agreement
              </h3>
              <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-stone-200 bg-ivory-50 p-4 font-sans text-xs text-stone-700">
                {inspected.client.dpaText || "Default GuestLoop POPIA DPA"}
              </pre>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
