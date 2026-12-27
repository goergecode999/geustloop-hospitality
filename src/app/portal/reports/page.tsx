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
import { FileDown, Filter } from "lucide-react";
import { KpiCard } from "@/components/ui";
import { formatZar, formatZarCompact } from "@/lib/format";

export default function PortalReportsPage() {
  const [period, setPeriod] = useState<"monthly" | "quarterly" | "annual">("annual");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [analytics, setAnalytics] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  async function loadReport(p = period, f = fromDate, t = toDate) {
    setLoading(true);
    const params = new URLSearchParams({ period: p });
    if (f) params.set("from", f);
    if (t) params.set("to", t);
    const res = await fetch(`/api/portal/reports?${params.toString()}`);
    const json = await res.json();
    setAnalytics(json.analytics);
    setLoading(false);
  }

  useEffect(() => {
    void loadReport(period);
  }, [period]);

  const exportQuery = new URLSearchParams({ period });
  if (fromDate) exportQuery.set("from", fromDate);
  if (toDate) exportQuery.set("to", toDate);

  if (loading || !analytics) {
    return <div className="py-12 text-center text-sm text-stone-500">Generating analytics report...</div>;
  }

  const { kpis, attribution, acquisitionChannels, campaignPerformance } = analytics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            Analytics, Reporting &amp; Revenue Attribution
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Monthly, quarterly, and annual reports with downloadable PDF &amp; CSV exports and transparent revenue attribution.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <a
            href={`/api/portal/reports?${exportQuery.toString()}&format=pdf`}
            className="btn-primary py-2 text-xs"
          >
            <FileDown className="h-4 w-4" /> Download PDF Report
          </a>
          <a
            href={`/api/portal/reports?${exportQuery.toString()}&format=csv`}
            className="btn-secondary py-2 text-xs"
          >
            <FileDown className="h-4 w-4" /> Download CSV Report
          </a>
        </div>
      </div>

      {/* Date & Period Filter Bar */}
      <div className="card-surface flex flex-wrap items-end gap-4 p-4">
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-stone-500">
            Report Period
          </label>
          <div className="flex gap-1.5">
            {(["monthly", "quarterly", "annual"] as const).map((p) => (
              <button
                key={p}
                type="button"
                onClick={() => setPeriod(p)}
                className={`rounded-xl px-3.5 py-2 text-xs font-semibold capitalize ${
                  period === p
                    ? "bg-winelands-700 text-white"
                    : "border border-stone-200 bg-white text-stone-700"
                }`}
              >
                {p}
              </button>
            ))}
          </div>
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-stone-500">
            Custom From
          </label>
          <input
            type="date"
            value={fromDate}
            onChange={(e) => setFromDate(e.target.value)}
            className="input-field py-1.5 text-xs"
          />
        </div>
        <div>
          <label className="mb-1 block text-[11px] font-semibold uppercase text-stone-500">
            Custom To
          </label>
          <input
            type="date"
            value={toDate}
            onChange={(e) => setToDate(e.target.value)}
            className="input-field py-1.5 text-xs"
          />
        </div>
        <button
          type="button"
          onClick={() => loadReport(period, fromDate, toDate)}
          className="btn-secondary py-2 text-xs"
        >
          <Filter className="h-3.5 w-3.5" /> Apply Filter
        </button>
        <span className="ml-auto text-xs text-stone-500">
          Window: {analytics.dateFrom} to {analytics.dateTo}
        </span>
      </div>

      {/* KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard title="Retention Rate" value={`${kpis.customerRetentionRatePct}%`} subtitle={`${kpis.returningCustomers} of ${kpis.totalPreviousGuests} guests returned`} accent="green" />
        <KpiCard title="Repeat Booking Revenue" value={formatZar(kpis.repeatBookingRevenueZar)} subtitle={`Avg Guest CLV: ${formatZar(kpis.averageClvZar)}`} accent="green" />
        <KpiCard title="Confirmed Direct Bookings" value={String(kpis.confirmedDirectBookings)} subtitle={`${kpis.totalEnquiries} enquiries logged`} accent="terracotta" />
        <KpiCard title="Est. 3rd-Party OTA Savings" value={formatZar(kpis.estimatedOtaSavingsZar)} subtitle="Saved commission on direct repeats" accent="terracotta" />
      </div>

      {/* Channel Revenue Chart + Attribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card-surface p-6 lg:col-span-7">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Revenue by Acquisition Channel (ZAR)
          </h2>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={acquisitionChannels}>
                <XAxis dataKey="label" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip formatter={(v: number) => formatZar(v)} />
                <Legend />
                <Bar dataKey="revenueZar" name="Booking Revenue (ZAR)" fill="#1A4B3A" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface p-6 lg:col-span-5">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Transparent Revenue Attribution Breakdown
          </h2>
          <div className="mt-4 space-y-4">
            {[
              { title: "Generated by GuestLoop Campaigns", d: attribution.generatedByGuestLoop },
              { title: "Influenced by GuestLoop Touchpoints", d: attribution.influencedByGuestLoop },
              { title: "Unattributed (Organic / OTA / Walk-In)", d: attribution.unattributed },
            ].map((row) => (
              <div key={row.title} className="rounded-xl border border-stone-200 bg-ivory-50 p-3.5">
                <div className="flex items-center justify-between text-xs">
                  <span className="font-semibold text-karoo-900">{row.title}</span>
                  <span className="font-bold text-winelands-700">{row.d.sharePct}%</span>
                </div>
                <p className="mt-1 text-sm font-bold text-karoo-900">
                  {formatZar(row.d.revenueZar)} ({row.d.bookings} confirmed bookings)
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-relaxed text-stone-500">
            {attribution.explanation}
          </p>
        </div>
      </div>

      {/* Campaign ROI Table */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Campaign Delivery &amp; Attributed Booking Impact
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-5 py-3">Campaign</th>
                <th className="px-4 py-3">Channel</th>
                <th className="px-4 py-3">Sent / Delivered</th>
                <th className="px-4 py-3">Responses</th>
                <th className="px-4 py-3">Attributed Bookings</th>
                <th className="px-4 py-3">Attributed Revenue</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {campaignPerformance.map((c: any) => (
                <tr key={c.id}>
                  <td className="px-5 py-3 font-semibold text-karoo-900">{c.name}</td>
                  <td className="px-4 py-3 text-xs">{c.channel}</td>
                  <td className="px-4 py-3 text-xs">{c.sentCount} / {c.deliveredCount}</td>
                  <td className="px-4 py-3 text-xs">{c.respondedCount}</td>
                  <td className="px-4 py-3 text-xs font-semibold">{c.attributedBookings}</td>
                  <td className="px-4 py-3 font-semibold text-winelands-700">
                    {formatZar(c.attributedRevenueZar)}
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
