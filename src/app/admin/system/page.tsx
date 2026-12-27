"use client";

import { useEffect, useState } from "react";
import { CheckCircle2, Database, RefreshCcw, Server } from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatDateTimeZA, PROPERTY_TYPE_LABELS } from "@/lib/format";

export default function AdminSystemPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/admin/system");
    const json = await res.json();
    setData(json);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function updateLeadStatus(consultationId: string, status: string) {
    await fetch("/api/admin/system", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_CONSULTATION_STATUS", consultationId, status }),
    });
    await load();
  }

  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading system telemetry...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            System Health, Leads, Error Logs &amp; Audit Trail
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Real-time diagnostics, integration adapters, website leads, and immutable administrator audit history.
          </p>
        </div>
        <button type="button" onClick={load} className="btn-secondary py-1.5 text-xs">
          <RefreshCcw className="h-3.5 w-3.5" /> Refresh
        </button>
      </div>

      {/* System Health Cards */}
      <div className="grid gap-4 md:grid-cols-3">
        <div className="card-surface p-5">
          <div className="flex items-center gap-2 text-winelands-700">
            <Server className="h-5 w-5" />
            <h2 className="text-sm font-bold">Runtime &amp; Queue</h2>
          </div>
          <p className="mt-3 text-xs text-stone-600">
            Node {data.health.nodeVersion} • Uptime {data.health.uptimeSeconds}s
          </p>
          <p className="mt-1 text-xs font-semibold text-karoo-900">
            Queue Engine: {data.health.queueMode}
          </p>
        </div>
        <div className="card-surface p-5">
          <div className="flex items-center gap-2 text-winelands-700">
            <Database className="h-5 w-5" />
            <h2 className="text-sm font-bold">Database Telemetry</h2>
          </div>
          <p className="mt-3 text-xs text-stone-600">
            {data.health.counts.orgCount} Tenants • {data.health.counts.userCount} Users •{" "}
            {data.health.counts.guestCount} Guests
          </p>
          <p className="mt-1 text-xs text-stone-600">
            {data.health.counts.bookingCount} Bookings • {data.health.counts.workflowCount} Workflows
          </p>
        </div>
        <div className="card-surface p-5">
          <h2 className="text-sm font-bold text-karoo-900">Integration Adapters</h2>
          <ul className="mt-2.5 space-y-1.5 text-xs">
            <li className="flex justify-between">
              <span>SMTP Email Server</span>
              <span className="font-semibold">
                {data.health.integrations.smtpConfigured ? "Connected" : "Internal Outbox Mode"}
              </span>
            </li>
            <li className="flex justify-between">
              <span>WhatsApp Cloud API</span>
              <span className="font-semibold">
                {data.health.integrations.whatsappCloudApiConfigured ? "Connected" : "Click-to-Chat Fallback"}
              </span>
            </li>
            <li className="flex justify-between">
              <span>AI Intelligence API</span>
              <span className="font-semibold">
                {data.health.integrations.aiApiConfigured ? "API Enabled" : "Rule-Based Fallback"}
              </span>
            </li>
          </ul>
        </div>
      </div>

      {/* Public Website Consultation Leads */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Public Consultation Requests ({data.consultations.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-6 py-3">Property</th>
                <th className="px-4 py-3">Contact</th>
                <th className="px-4 py-3">Type / Rooms</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Update</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {data.consultations.map((c: any) => (
                <tr key={c.id}>
                  <td className="px-6 py-3.5">
                    <p className="font-semibold text-karoo-900">{c.businessName}</p>
                    <p className="max-w-xs truncate text-xs text-stone-500">{c.message}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <p className="font-medium">{c.contactName}</p>
                    <p className="text-stone-500">{c.email}</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs text-stone-600">
                    {PROPERTY_TYPE_LABELS[c.propertyType] || c.propertyType} • {c.roomCount || "—"} rooms
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge status={c.status} />
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={c.status}
                      onChange={(e) => updateLeadStatus(c.id, e.target.value)}
                      className="rounded-lg border border-stone-200 px-2 py-1 text-xs"
                    >
                      <option value="NEW">NEW</option>
                      <option value="CONTACTED">CONTACTED</option>
                      <option value="DEMO_SCHEDULED">DEMO SCHEDULED</option>
                      <option value="CONVERTED">CONVERTED</option>
                      <option value="CLOSED">CLOSED</option>
                    </select>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Audit Trail & Error Logs */}
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface overflow-hidden">
          <div className="border-b border-stone-200 px-6 py-4">
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Administrator Audit Trail
            </h2>
          </div>
          <div className="max-h-96 divide-y divide-stone-100 overflow-y-auto px-6 py-3">
            {data.auditLogs.map((a: any) => (
              <div key={a.id} className="py-2.5 text-xs">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-karoo-900">{a.action}</span>
                  <span className="text-stone-400">{formatDateTimeZA(a.createdAt)}</span>
                </div>
                <p className="text-stone-500">
                  {a.actorEmail} ({a.actorRole}) • {a.entityType}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="card-surface overflow-hidden">
          <div className="border-b border-stone-200 px-6 py-4">
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              System Error Logs ({data.health.counts.unresolvedErrors} open)
            </h2>
          </div>
          <div className="max-h-96 divide-y divide-stone-100 overflow-y-auto px-6 py-3">
            {data.errorLogs.length === 0 ? (
              <div className="flex items-center gap-2 py-8 text-sm text-emerald-700">
                <CheckCircle2 className="h-5 w-5" /> Zero system errors recorded.
              </div>
            ) : (
              data.errorLogs.map((e: any) => (
                <div key={e.id} className="py-3 text-xs">
                  <div className="flex items-center justify-between">
                    <StatusBadge status={e.level} label={`${e.level} • ${e.source}`} />
                    <span className="text-stone-400">{formatDateTimeZA(e.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-stone-700">{e.message}</p>
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
