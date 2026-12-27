"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  Building2,
  TrendingUp,
  AlertCircle,
  Wallet,
  Users,
  Megaphone,
  ArrowRight,
  ShieldAlert,
} from "lucide-react";
import { KpiCard, StatusBadge } from "@/components/ui";
import { formatDateTimeZA, formatZar, PROPERTY_TYPE_LABELS } from "@/lib/format";

interface OverviewData {
  metrics: {
    activeGuesthouses: number;
    totalGuesthouses: number;
    mrrZar: number;
    outstandingPaymentsZar: number;
    monthlyExpensesZar: number;
    totalSubscriptionRevenueZar: number;
    monthlyProfitEstimateZar: number;
    clientRetentionPct: number;
    totalGuests: number;
    totalBookings: number;
    totalCampaigns: number;
    newConsultations: number;
  };
  killSwitch: { stopped: boolean; reason?: string };
  queueMode: string;
  clients: {
    id: string;
    name: string;
    propertyType: string;
    city: string | null;
    status: string;
    guestCount: number;
    bookingCount: number;
    campaignCount: number;
    planName: string;
    monthlyFeeZar: number;
    paymentStatus: string;
  }[];
  recentConsultations: {
    id: string;
    businessName: string;
    contactName: string;
    email: string;
    status: string;
    createdAt: string;
  }[];
  recentAuditLogs: {
    id: string;
    actorEmail: string;
    actorRole: string;
    action: string;
    entityType: string;
    createdAt: string;
  }[];
}

export default function AdminOverviewPage() {
  const [data, setData] = useState<OverviewData | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/admin/overview")
      .then((r) => r.json())
      .then((d) => {
        setData(d);
        setLoading(false);
      });
  }, []);

  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading platform overview...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            GuestLoop Business &amp; Operations Control Centre
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Multi-tenant accommodation client monitoring, recurring revenue, and platform health.
          </p>
        </div>
        <div className="flex flex-wrap gap-2.5">
          <Link href="/admin/clients" className="btn-primary">
            + Register Guesthouse
          </Link>
          <Link href="/admin/subscriptions" className="btn-secondary">
            Manage Invoices
          </Link>
        </div>
      </div>

      {data.killSwitch.stopped && (
        <div className="flex items-center justify-between rounded-2xl border border-red-300 bg-red-50 px-5 py-4 text-sm text-red-800">
          <div className="flex items-center gap-2.5">
            <ShieldAlert className="h-5 w-5 shrink-0 text-red-600" />
            <span>
              <strong>Global Emergency Outbound Marketing Stop is ACTIVE.</strong>{" "}
              {data.killSwitch.reason || "All outbound marketing campaigns are currently paused."}
            </span>
          </div>
          <Link href="/admin/system" className="btn-danger py-1.5 text-xs">
            Manage Switch
          </Link>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <KpiCard
          title="Active Guesthouses"
          value={`${data.metrics.activeGuesthouses} / ${data.metrics.totalGuesthouses}`}
          subtitle={`Client retention: ${data.metrics.clientRetentionPct}%`}
          accent="green"
        />
        <KpiCard
          title="Monthly Recurring Revenue"
          value={formatZar(data.metrics.mrrZar)}
          subtitle={`Collected total: ${formatZar(data.metrics.totalSubscriptionRevenueZar)}`}
          accent="green"
        />
        <KpiCard
          title="Monthly Operating Expenses"
          value={formatZar(data.metrics.monthlyExpensesZar)}
          subtitle={`Est. Monthly Profit: ${formatZar(data.metrics.monthlyProfitEstimateZar)}`}
          accent={data.metrics.monthlyProfitEstimateZar >= 0 ? "green" : "red"}
        />
        <KpiCard
          title="Outstanding Client Payments"
          value={formatZar(data.metrics.outstandingPaymentsZar)}
          subtitle={`${data.metrics.newConsultations} new website consultation lead(s)`}
          accent="terracotta"
        />
      </div>

      <div className="grid gap-4 sm:grid-cols-3">
        <div className="card-surface flex items-center gap-4 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-winelands-50 text-winelands-700">
            <Users className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-stone-500">Managed Guest Records (Isolated)</p>
            <p className="text-xl font-bold text-karoo-900">{data.metrics.totalGuests}</p>
          </div>
        </div>
        <div className="card-surface flex items-center gap-4 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-terracotta-50 text-terracotta-600">
            <Building2 className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-stone-500">Tracked Bookings Across Tenants</p>
            <p className="text-xl font-bold text-karoo-900">{data.metrics.totalBookings}</p>
          </div>
        </div>
        <div className="card-surface flex items-center gap-4 p-4">
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-stone-100 text-stone-700">
            <Megaphone className="h-5 w-5" />
          </div>
          <div>
            <p className="text-xs text-stone-500">Active Campaigns &amp; Queue</p>
            <p className="text-sm font-bold text-karoo-900">
              {data.metrics.totalCampaigns} Campaigns • {data.queueMode === "BULLMQ_REDIS" ? "Redis BullMQ" : "PG Durable Queue"}
            </p>
          </div>
        </div>
      </div>

      {/* Client Portfolio Table */}
      <div className="card-surface overflow-hidden">
        <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
          <div>
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Client Accommodation Establishments
            </h2>
            <p className="text-xs text-stone-500">
              Each guesthouse operates inside an isolated tenant database boundary.
            </p>
          </div>
          <Link
            href="/admin/clients"
            className="inline-flex items-center gap-1 text-xs font-semibold text-winelands-700 hover:underline"
          >
            Manage All Clients <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-6 py-3">Establishment</th>
                <th className="px-4 py-3">Type</th>
                <th className="px-4 py-3">Package</th>
                <th className="px-4 py-3">Guests / Bookings</th>
                <th className="px-4 py-3">Account Status</th>
                <th className="px-4 py-3">Payment</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {data.clients.map((c) => (
                <tr key={c.id} className="hover:bg-ivory-50/60">
                  <td className="px-6 py-3.5">
                    <p className="font-semibold text-karoo-900">{c.name}</p>
                    <p className="text-xs text-stone-500">{c.city || "South Africa"}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-stone-600">
                    {PROPERTY_TYPE_LABELS[c.propertyType] || c.propertyType}
                  </td>
                  <td className="px-4 py-3.5">
                    <p className="font-medium text-karoo-900">{c.planName}</p>
                    <p className="text-xs text-stone-500">{formatZar(c.monthlyFeeZar)}/mo</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <span className="font-semibold text-karoo-900">{c.guestCount}</span> guests •{" "}
                    <span className="font-semibold text-karoo-900">{c.bookingCount}</span> stays
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={c.paymentStatus} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Bottom Split: Consultation Leads + Audit Trail */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-karoo-900">
              Website Consultation Leads
            </h2>
            <Link href="/admin/system" className="text-xs font-semibold text-winelands-700">
              View All
            </Link>
          </div>
          <div className="mt-4 space-y-3">
            {data.recentConsultations.length === 0 ? (
              <p className="text-sm text-stone-500">No consultation requests yet.</p>
            ) : (
              data.recentConsultations.map((lead) => (
                <div
                  key={lead.id}
                  className="flex items-center justify-between rounded-xl border border-stone-100 bg-ivory-50 p-3.5"
                >
                  <div>
                    <p className="text-sm font-semibold text-karoo-900">
                      {lead.businessName}
                    </p>
                    <p className="text-xs text-stone-500">
                      {lead.contactName} • {lead.email}
                    </p>
                  </div>
                  <StatusBadge status={lead.status} />
                </div>
              ))
            )}
          </div>
        </div>

        <div className="card-surface p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-serif text-lg font-bold text-karoo-900">
              Recent Platform Audit Trail
            </h2>
            <Link href="/admin/system" className="text-xs font-semibold text-winelands-700">
              Full Log
            </Link>
          </div>
          <div className="mt-4 space-y-2.5">
            {data.recentAuditLogs.slice(0, 7).map((log) => (
              <div
                key={log.id}
                className="flex items-center justify-between border-b border-stone-100 pb-2 text-xs last:border-0"
              >
                <div>
                  <span className="font-semibold text-karoo-900">{log.action}</span>{" "}
                  <span className="text-stone-500">({log.entityType})</span>
                  <p className="text-[11px] text-stone-400">
                    by {log.actorEmail} ({log.actorRole})
                  </p>
                </div>
                <span className="text-stone-400">{formatDateTimeZA(log.createdAt)}</span>
              </div>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
