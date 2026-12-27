"use client";

import { useEffect, useState } from "react";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import { Plus, Download } from "lucide-react";
import { KpiCard } from "@/components/ui";
import { formatDateZA, formatZar } from "@/lib/format";

export default function AdminFinancialsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    category: "HOSTING_INFRASTRUCTURE",
    description: "",
    amountZar: "",
    expenseDate: new Date().toISOString().slice(0, 10),
    vendor: "",
    isRecurring: false,
  });
  const [submitting, setSubmitting] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/financials");
    const json = await res.json();
    setData(json);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function addExpense(e: React.FormEvent) {
    e.preventDefault();
    setSubmitting(true);
    const res = await fetch("/api/admin/financials", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ ...form, amountZar: Number(form.amountZar) }),
    });
    setSubmitting(false);
    if (res.ok) {
      setForm({
        category: "HOSTING_INFRASTRUCTURE",
        description: "",
        amountZar: "",
        expenseDate: new Date().toISOString().slice(0, 10),
        vendor: "",
        isRecurring: false,
      });
      await load();
    }
  }

  function exportCsv() {
    if (!data) return;
    const lines = [
      ["Date", "Category", "Description", "Vendor", "Recurring", "Amount (ZAR)"],
      ...data.expenses.map((e: any) => [
        e.expenseDate.slice(0, 10),
        e.category,
        e.description,
        e.vendor || "",
        e.isRecurring ? "Yes" : "No",
        Number(e.amountZar).toFixed(2),
      ]),
    ];
    const csv = lines.map((r: string[]) => r.map((v) => `"${v.replace(/"/g, '""')}"`).join(",")).join("\n");
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `guestloop-business-expenses-${new Date().toISOString().slice(0, 10)}.csv`;
    a.click();
  }

  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading financials...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            GuestLoop Internal Financial Management
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Subscription MRR, operating expenses, client acquisition revenue, and monthly profitability estimates.
          </p>
        </div>
        <button type="button" onClick={exportCsv} className="btn-secondary">
          <Download className="h-4 w-4" /> Export Expenses CSV
        </button>
      </div>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Monthly Recurring Revenue"
          value={formatZar(data.summary.mrrZar)}
          accent="green"
        />
        <KpiCard
          title="Total Collected Subscription Revenue"
          value={formatZar(data.summary.paidRevenueZar)}
          subtitle={`Outstanding: ${formatZar(data.summary.outstandingZar)}`}
        />
        <KpiCard
          title="Recurring Monthly Expenses"
          value={formatZar(data.summary.monthlyRecurringExpensesZar)}
          subtitle={`All recorded expenses: ${formatZar(data.summary.totalExpensesZar)}`}
          accent="terracotta"
        />
        <KpiCard
          title="Est. Monthly Net Profitability"
          value={formatZar(data.summary.estimatedMonthlyProfitZar)}
          accent={data.summary.estimatedMonthlyProfitZar >= 0 ? "green" : "red"}
        />
      </div>

      {/* Revenue vs Expenses Chart */}
      <div className="card-surface p-6">
        <h2 className="font-serif text-xl font-bold text-karoo-900">
          6-Month Subscription Revenue vs Operating Expenses (ZAR)
        </h2>
        <div className="mt-4 h-72 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data.monthlyFinancials}>
              <XAxis dataKey="month" tick={{ fontSize: 12 }} />
              <YAxis tick={{ fontSize: 12 }} />
              <Tooltip formatter={(v: number) => formatZar(v)} />
              <Legend />
              <Bar dataKey="revenueZar" name="Paid Subscription Revenue" fill="#1A4B3A" radius={[6, 6, 0, 0]} />
              <Bar dataKey="expensesZar" name="Operating Expenses" fill="#C27D46" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={addExpense} className="card-surface space-y-4 p-6 lg:col-span-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Record Business Expense
          </h2>
          <div>
            <label className="mb-1 block text-xs font-semibold">Category</label>
            <select
              value={form.category}
              onChange={(e) => setForm({ ...form, category: e.target.value })}
              className="input-field"
            >
              <option value="HOSTING_INFRASTRUCTURE">Hosting &amp; Infrastructure</option>
              <option value="SOFTWARE_TOOLS">Software &amp; SMTP Tools</option>
              <option value="MARKETING_SALES">Marketing &amp; Sales</option>
              <option value="SALARIES_CONTRACTORS">Salaries &amp; Support</option>
              <option value="OFFICE_ADMIN">Office &amp; Legal / POPIA</option>
              <option value="SUPPORT_OPERATIONS">Support Operations</option>
              <option value="OTHER">Other</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Description *</label>
            <input
              required
              value={form.description}
              onChange={(e) => setForm({ ...form, description: e.target.value })}
              placeholder="e.g., Off-site PostgreSQL Backup Volume"
              className="input-field"
            />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-semibold">Amount (ZAR) *</label>
              <input
                required
                type="number"
                step="0.01"
                min="1"
                value={form.amountZar}
                onChange={(e) => setForm({ ...form, amountZar: e.target.value })}
                className="input-field"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Date *</label>
              <input
                required
                type="date"
                value={form.expenseDate}
                onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
                className="input-field"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Vendor</label>
            <input
              value={form.vendor}
              onChange={(e) => setForm({ ...form, vendor: e.target.value })}
              placeholder="e.g., Hetzner Cloud"
              className="input-field"
            />
          </div>
          <label className="flex items-center gap-2 text-xs font-medium text-stone-700">
            <input
              type="checkbox"
              checked={form.isRecurring}
              onChange={(e) => setForm({ ...form, isRecurring: e.target.checked })}
            />
            Recurring monthly operating expense
          </label>
          <button type="submit" disabled={submitting} className="btn-primary w-full">
            <Plus className="h-4 w-4" /> {submitting ? "Saving..." : "Record Expense"}
          </button>
        </form>

        <div className="card-surface overflow-hidden lg:col-span-8">
          <div className="border-b border-stone-200 px-6 py-4">
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Expense Ledger ({data.expenses.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-5 py-3">Date</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Category</th>
                  <th className="px-4 py-3">Amount</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.expenses.map((e: any) => (
                  <tr key={e.id}>
                    <td className="px-5 py-3 text-xs text-stone-500">
                      {formatDateZA(e.expenseDate)}
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-karoo-900">{e.description}</p>
                      <p className="text-xs text-stone-400">
                        {e.vendor || "Internal"} {e.isRecurring ? "• Recurring" : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {e.category.replace(/_/g, " ")}
                    </td>
                    <td className="px-4 py-3 font-semibold text-karoo-900">
                      {formatZar(e.amountZar)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
