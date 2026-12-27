"use client";

import { useEffect, useState } from "react";
import { FileDown, Plus, CheckCircle2, Edit3 } from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatDateZA, formatZar } from "@/lib/format";

export default function AdminSubscriptionsPage() {
  const [plans, setPlans] = useState<any[]>([]);
  const [subscriptions, setSubscriptions] = useState<any[]>([]);
  const [invoices, setInvoices] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [msg, setMsg] = useState("");
  const [invoiceOrgId, setInvoiceOrgId] = useState("");
  const [editingPlan, setEditingPlan] = useState<string | null>(null);
  const [planFeeInput, setPlanFeeInput] = useState("");

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/subscriptions");
    const data = await res.json();
    setPlans(data.plans || []);
    setSubscriptions(data.subscriptions || []);
    setInvoices(data.invoices || []);
    if (!invoiceOrgId && data.subscriptions?.[0]) {
      setInvoiceOrgId(data.subscriptions[0].organizationId);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function generateInvoice(e: React.FormEvent) {
    e.preventDefault();
    if (!invoiceOrgId) return;
    const res = await fetch("/api/admin/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_INVOICE", organizationId: invoiceOrgId }),
    });
    const data = await res.json();
    if (res.ok) {
      setMsg(`Generated invoice ${data.invoice.invoiceNumber} (${formatZar(data.invoice.totalZar)})`);
      await load();
    } else {
      setMsg(data.error || "Could not generate invoice");
    }
  }

  async function markPaid(invoiceId: string) {
    const res = await fetch("/api/admin/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "RECORD_PAYMENT",
        invoiceId,
        paymentMethod: "EFT Bank Transfer",
      }),
    });
    if (res.ok) {
      setMsg("Payment recorded and client subscription marked PAID.");
      await load();
    }
  }

  async function savePlanFee(code: string) {
    const res = await fetch("/api/admin/subscriptions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "UPDATE_PLAN_FEE",
        planCode: code,
        monthlyFeeZar: Number(planFeeInput),
      }),
    });
    if (res.ok) {
      setEditingPlan(null);
      setMsg(`Updated ${code} package monthly fee to ${formatZar(planFeeInput)}.`);
      await load();
    }
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading subscriptions...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-karoo-900">
          Subscriptions, Service Packages &amp; Invoices
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Manage Starter, Growth, and Premium ZAR service packages, record manual EFT payments, and download PDF invoices.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          {msg}
        </div>
      )}

      {/* Service Packages */}
      <div className="grid gap-4 md:grid-cols-3">
        {plans.map((p) => (
          <div key={p.id} className="card-surface p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-serif text-xl font-bold text-karoo-900">{p.name}</h2>
              <span className="font-mono text-xs text-stone-400">{p.code}</span>
            </div>
            {editingPlan === p.code ? (
              <div className="mt-3 flex items-center gap-2">
                <input
                  type="number"
                  value={planFeeInput}
                  onChange={(e) => setPlanFeeInput(e.target.value)}
                  className="input-field py-1.5"
                />
                <button
                  type="button"
                  onClick={() => savePlanFee(p.code)}
                  className="btn-primary py-1.5 text-xs"
                >
                  Save
                </button>
              </div>
            ) : (
              <div className="mt-2 flex items-center justify-between">
                <p className="text-2xl font-bold text-winelands-700">
                  {formatZar(p.monthlyFeeZar)}
                  <span className="text-xs font-normal text-stone-500"> / month</span>
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setEditingPlan(p.code);
                    setPlanFeeInput(String(p.monthlyFeeZar));
                  }}
                  className="inline-flex items-center gap-1 text-xs font-medium text-stone-500 hover:text-karoo-900"
                >
                  <Edit3 className="h-3.5 w-3.5" /> Customise
                </button>
              </div>
            )}
            <p className="mt-2 text-xs text-stone-600">{p.description}</p>
            <p className="mt-3 text-[11px] text-stone-400">
              Limits: {p.maxGuests?.toLocaleString()} guests • {p.maxStaff} staff accounts
            </p>
          </div>
        ))}
      </div>

      {/* Generate Invoice Bar */}
      <form
        onSubmit={generateInvoice}
        className="card-surface flex flex-wrap items-center justify-between gap-4 p-5"
      >
        <div>
          <h3 className="text-sm font-bold text-karoo-900">
            Generate Monthly Subscription Tax Invoice
          </h3>
          <p className="text-xs text-stone-500">
            Manual billing without paid payment gateway dependency — includes 15% SA VAT &amp; instant PDF download.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={invoiceOrgId}
            onChange={(e) => setInvoiceOrgId(e.target.value)}
            className="input-field w-64 py-2 text-xs"
          >
            {subscriptions.map((s) => (
              <option key={s.id} value={s.organizationId}>
                {s.organization.name} ({s.plan.name})
              </option>
            ))}
          </select>
          <button type="submit" className="btn-primary py-2 text-xs">
            <Plus className="h-4 w-4" /> Generate Invoice
          </button>
        </div>
      </form>

      {/* Active Client Subscriptions */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Client Contracts &amp; Renewals
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-6 py-3">Establishment</th>
                <th className="px-4 py-3">Package &amp; Fee</th>
                <th className="px-4 py-3">Contract Start</th>
                <th className="px-4 py-3">Renewal Date</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {subscriptions.map((s) => (
                <tr key={s.id}>
                  <td className="px-6 py-3.5 font-semibold text-karoo-900">
                    {s.organization.name}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium">{s.plan.name}</p>
                    <p className="text-xs text-stone-500">
                      {formatZar(s.customMonthlyFeeZar ?? s.plan.monthlyFeeZar)}/mo
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-stone-600">
                    {formatDateZA(s.contractStartDate)}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-stone-600">
                    {formatDateZA(s.contractRenewalDate)}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={s.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={s.paymentStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Invoices Ledger */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Client Invoices &amp; Payment History
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-6 py-3">Invoice #</th>
                <th className="px-4 py-3">Client</th>
                <th className="px-4 py-3">Issued / Due</th>
                <th className="px-4 py-3">Total (incl. VAT)</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {invoices.map((inv) => (
                <tr key={inv.id}>
                  <td className="px-6 py-3.5 font-mono text-xs font-semibold text-karoo-900">
                    {inv.invoiceNumber}
                  </td>
                  <td className="px-4 py-3.5 text-xs font-medium">
                    {inv.organization.name}
                  </td>
                  <td className="px-4 py-3.5 text-xs text-stone-500">
                    {formatDateZA(inv.issueDate)} / Due {formatDateZA(inv.dueDate)}
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-karoo-900">
                    {formatZar(inv.totalZar)}
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={inv.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <div className="flex items-center gap-2">
                      {inv.status !== "PAID" && (
                        <button
                          type="button"
                          onClick={() => markPaid(inv.id)}
                          className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800 hover:bg-emerald-100"
                        >
                          <CheckCircle2 className="h-3.5 w-3.5" /> Mark Paid
                        </button>
                      )}
                      <a
                        href={`/api/admin/invoices/${inv.id}/pdf`}
                        className="inline-flex items-center gap-1 rounded-lg border border-stone-200 px-2.5 py-1 text-xs font-medium text-stone-700 hover:bg-stone-50"
                      >
                        <FileDown className="h-3.5 w-3.5" /> PDF
                      </a>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
