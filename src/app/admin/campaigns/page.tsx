"use client";

import { useEffect, useState } from "react";
import { AlertOctagon, ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatDateTimeZA } from "@/lib/format";

export default function AdminCampaignsPage() {
  const [stopped, setStopped] = useState(false);
  const [reason, setReason] = useState("");
  const [clients, setClients] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    const [sysRes, cliRes] = await Promise.all([
      fetch("/api/admin/system").then((r) => r.json()),
      fetch("/api/admin/clients").then((r) => r.json()),
    ]);
    setStopped(Boolean(sysRes.killSwitch?.enabled));
    setReason(sysRes.killSwitch?.reason || "");
    setClients(cliRes.clients || []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function toggleGlobalKillSwitch() {
    setSaving(true);
    await fetch("/api/admin/system", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "TOGGLE_GLOBAL_KILL_SWITCH",
        enabled: !stopped,
        reason: !stopped
          ? reason || "Platform administrator emergency pause of all outbound marketing"
          : "",
      }),
    });
    setSaving(false);
    await load();
  }

  async function toggleTenantKill(orgId: string, paused: boolean) {
    await fetch(`/api/admin/clients/${orgId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outboundMarketingPaused: !paused }),
    });
    await load();
  }

  if (loading) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading campaign oversight...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-karoo-900">
          Automated Campaign &amp; Emergency Outbound Oversight
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Monitor client retention campaigns across all establishments and control the global emergency marketing kill switch.
        </p>
      </div>

      {/* Global Emergency Kill Switch */}
      <div
        className={`card-surface border-2 p-6 ${
          stopped ? "border-red-500 bg-red-50/70" : "border-winelands-200 bg-white"
        }`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-start gap-3">
            {stopped ? (
              <AlertOctagon className="mt-0.5 h-6 w-6 text-red-600" />
            ) : (
              <ShieldCheck className="mt-0.5 h-6 w-6 text-winelands-700" />
            )}
            <div>
              <h2 className="font-serif text-xl font-bold text-karoo-900">
                Global Emergency Outbound Marketing Switch
              </h2>
              <p className="mt-1 text-xs text-stone-600">
                Immediately halts all outbound marketing emails, WhatsApp campaigns, and automated retention sends across every guesthouse tenant.
              </p>
            </div>
          </div>
          <button
            type="button"
            disabled={saving}
            onClick={toggleGlobalKillSwitch}
            className={stopped ? "btn-primary" : "btn-danger"}
          >
            {saving
              ? "Updating..."
              : stopped
              ? "Resume Global Outbound Marketing"
              : "ACTIVATE GLOBAL EMERGENCY STOP"}
          </button>
        </div>
        {!stopped && (
          <div className="mt-4 max-w-xl">
            <input
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="Optional reason recorded in audit trail when activating emergency stop"
              className="input-field text-xs"
            />
          </div>
        )}
      </div>

      {/* Per-Tenant Outbound Controls */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Per-Establishment Outbound Marketing Status
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-6 py-3">Accommodation Business</th>
                <th className="px-4 py-3">Campaigns Run</th>
                <th className="px-4 py-3">Guests / Enquiries</th>
                <th className="px-4 py-3">Outbound State</th>
                <th className="px-4 py-3">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {clients.map((c) => (
                <tr key={c.id}>
                  <td className="px-6 py-3.5 font-semibold text-karoo-900">{c.name}</td>
                  <td className="px-4 py-3.5 text-xs">{c._count.campaigns} campaigns</td>
                  <td className="px-4 py-3.5 text-xs">
                    {c._count.guests} guests • {c._count.bookingEnquiries} enquiries
                  </td>
                  <td className="px-4 py-3.5">
                    <StatusBadge
                      status={c.outboundMarketingPaused ? "BLOCKED_KILL_SWITCH" : "ACTIVE"}
                      label={c.outboundMarketingPaused ? "Paused" : "Running"}
                    />
                  </td>
                  <td className="px-4 py-3.5">
                    <button
                      type="button"
                      onClick={() => toggleTenantKill(c.id, c.outboundMarketingPaused)}
                      className="btn-secondary py-1.5 text-xs"
                    >
                      {c.outboundMarketingPaused ? "Resume Outbound" : "Pause Outbound"}
                    </button>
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
