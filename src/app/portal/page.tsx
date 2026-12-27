"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  Legend,
  ResponsiveContainer,
} from "recharts";
import {
  ArrowRight,
  CalendarCheck2,
  MessageSquare,
  Sparkles,
  Workflow,
  ShieldCheck,
} from "lucide-react";
import { KpiCard, StatusBadge } from "@/components/ui";
import { formatDateTimeZA, formatZar, formatZarCompact } from "@/lib/format";

export default function PortalDashboardPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/portal/dashboard")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      });
  }, []);

  if (loading || !data?.analytics) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading property dashboard...</div>;
  }

  const { kpis, attribution, monthlySeries } = data.analytics;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            {data.organization?.name} — Retention Overview
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Track previous guests, automated retention journeys, direct repeat stays, and transparent OTA commission savings.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href="/portal/workflows" className="btn-secondary py-2 text-xs">
            <Workflow className="h-4 w-4" /> Workflows
          </Link>
          <Link href="/portal/reports" className="btn-primary py-2 text-xs">
            Download PDF/CSV Reports <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
      </div>

      {/* Primary KPI Grid */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Total Previous Guests"
          value={String(kpis.totalPreviousGuests)}
          subtitle={`${kpis.newCustomers} New • ${kpis.returningCustomers} Returning (${kpis.customerRetentionRatePct}% retention)`}
          accent="green"
        />
        <KpiCard
          title="Repeat Booking Revenue"
          value={formatZar(kpis.repeatBookingRevenueZar)}
          subtitle={`Avg Guest CLV: ${formatZar(kpis.averageClvZar)}`}
          accent="green"
        />
        <KpiCard
          title="Direct Enquiries vs Confirmed"
          value={`${kpis.totalEnquiries} / ${kpis.confirmedDirectBookings}`}
          subtitle={`${kpis.enquiryConversionRatePct}% confirmed conversion rate`}
          accent="terracotta"
        />
        <KpiCard
          title="Est. OTA Commission Savings"
          value={formatZar(kpis.estimatedOtaSavingsZar)}
          subtitle="Based on confirmed direct repeat stays"
          accent="terracotta"
        />
      </div>

      {/* Secondary KPIs */}
      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card-surface flex items-center justify-between p-4">
          <div>
            <p className="text-xs font-semibold uppercase text-stone-500">POPIA Marketing Consented</p>
            <p className="mt-1 text-xl font-bold text-karoo-900">
              {kpis.marketingConsentedGuests} / {kpis.totalPreviousGuests} guests
            </p>
          </div>
          <ShieldCheck className="h-7 w-7 text-winelands-700" />
        </div>
        <div className="card-surface flex items-center justify-between p-4">
          <div>
            <p className="text-xs font-semibold uppercase text-stone-500">Campaign Delivery / Response</p>
            <p className="mt-1 text-xl font-bold text-karoo-900">
              {kpis.campaignDeliveryRatePct}% / {kpis.campaignResponseRatePct}%
            </p>
          </div>
          <MessageSquare className="h-7 w-7 text-terracotta-500" />
        </div>
        <div className="card-surface flex items-center justify-between p-4">
          <div>
            <p className="text-xs font-semibold uppercase text-stone-500">Active Automated Workflows</p>
            <p className="mt-1 text-xl font-bold text-karoo-900">
              {data.workflows.filter((w: any) => w.isActive).length} / {data.workflows.length} running
            </p>
          </div>
          <Workflow className="h-7 w-7 text-winelands-700" />
        </div>
      </div>

      {/* Chart + Transparent Revenue Attribution */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card-surface p-6 lg:col-span-7">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-serif text-xl font-bold text-karoo-900">
                Direct vs Third-Party OTA Bookings &amp; Repeat Revenue
              </h2>
              <p className="text-xs text-stone-500">Monthly trend across confirmed stays</p>
            </div>
            <Link href="/portal/reports" className="text-xs font-semibold text-winelands-700 hover:underline">
              Full Analytics →
            </Link>
          </div>
          <div className="mt-4 h-72 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <AreaChart data={monthlySeries}>
                <XAxis dataKey="month" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} />
                <Tooltip />
                <Legend />
                <Area
                  type="monotone"
                  dataKey="directBookings"
                  name="Direct Bookings"
                  stroke="#1A4B3A"
                  fill="#1A4B3A"
                  fillOpacity={0.18}
                />
                <Area
                  type="monotone"
                  dataKey="otaBookings"
                  name="OTA Bookings"
                  stroke="#C27D46"
                  fill="#C27D46"
                  fillOpacity={0.18}
                />
              </AreaChart>
            </ResponsiveContainer>
          </div>
        </div>

        <div className="card-surface flex flex-col justify-between p-6 lg:col-span-5">
          <div>
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Transparent Revenue Attribution
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Only verified campaign-linked bookings are credited as generated by GuestLoop.
            </p>

            <div className="mt-5 space-y-3.5">
              {[
                {
                  label: "Generated by GuestLoop Campaigns",
                  data: attribution.generatedByGuestLoop,
                  bar: "bg-winelands-700",
                },
                {
                  label: "Influenced by GuestLoop Comms",
                  data: attribution.influencedByGuestLoop,
                  bar: "bg-terracotta-500",
                },
                {
                  label: "Unattributed (Organic / OTA)",
                  data: attribution.unattributed,
                  bar: "bg-stone-400",
                },
              ].map((row) => (
                <div key={row.label}>
                  <div className="flex justify-between text-xs">
                    <span className="font-medium text-stone-700">{row.label}</span>
                    <span className="font-bold text-karoo-900">
                      {formatZarCompact(row.data.revenueZar)} ({row.data.bookings} stays • {row.data.sharePct}%)
                    </span>
                  </div>
                  <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-stone-100">
                    <div
                      className={`h-full rounded-full ${row.bar}`}
                      style={{ width: `${Math.max(3, row.data.sharePct)}%` }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="mt-6 rounded-xl bg-ivory-100 p-3.5 text-xs text-stone-600">
            <strong className="text-karoo-900">Audit Rule:</strong> {attribution.explanation}
          </div>
        </div>
      </div>

      {/* Bottom Row: Recent Enquiries + Follow-Up Tasks & Activity */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-karoo-900">
              Recent Direct Booking Enquiries
            </h2>
            <Link href="/portal/enquiries" className="text-xs font-semibold text-winelands-700">
              Manage Pipeline →
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {data.recentEnquiries.map((e: any) => (
              <div
                key={e.id}
                className="flex items-center justify-between rounded-xl border border-stone-100 bg-ivory-50 px-4 py-3"
              >
                <div>
                  <p className="text-sm font-semibold text-karoo-900">
                    {e.guest.fullName}{" "}
                    <span className="font-mono text-xs font-normal text-stone-400">
                      ({e.enquiryReference})
                    </span>
                  </p>
                  <p className="text-xs text-stone-500">
                    {e.nights} nights • {e.roomPreference || "Room"} • Assigned to{" "}
                    {e.assignedTo?.fullName || "Unassigned"}
                  </p>
                </div>
                <StatusBadge status={e.status} />
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-karoo-900">
              Open Staff Follow-Up Tasks
            </h2>
            <Link href="/portal/communications" className="text-xs font-semibold text-winelands-700">
              All Tasks &amp; Comms →
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {data.openTasks.length === 0 ? (
              <p className="text-sm text-stone-500">All follow-up tasks completed.</p>
            ) : (
              data.openTasks.map((t: any) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-stone-100 bg-ivory-50 px-4 py-3"
                >
                  <div>
                    <p className="text-sm font-semibold text-karoo-900">{t.title}</p>
                    <p className="text-xs text-stone-500">
                      Due {formatDateTimeZA(t.dueDate)} •{" "}
                      {t.assignedTo?.fullName || "Team"}
                    </p>
                  </div>
                  <StatusBadge status={t.priority} />
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
