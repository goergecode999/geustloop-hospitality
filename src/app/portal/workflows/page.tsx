"use client";

import { useEffect, useState } from "react";
import {
  Play,
  Pause,
  RefreshCcw,
  Settings2,
  ShieldAlert,
  Zap,
  CheckCircle2,
} from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatDateTimeZA } from "@/lib/format";

export default function PortalWorkflowsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [editing, setEditing] = useState<any | null>(null);
  const [triggerGuestId, setTriggerGuestId] = useState("");
  const [banner, setBanner] = useState("");
  const [busy, setBusy] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/portal/workflows");
    const json = await res.json();
    setData(json);
    if (!triggerGuestId && json.guests?.[0]) {
      setTriggerGuestId(json.guests[0].id);
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function toggleWorkflow(wf: any) {
    await fetch("/api/portal/workflows", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ workflowId: wf.id, isActive: !wf.isActive }),
    });
    setBanner(`${wf.name} is now ${!wf.isActive ? "ACTIVE" : "PAUSED"}.`);
    await load();
  }

  async function saveWorkflowConfig(e: React.FormEvent) {
    e.preventDefault();
    if (!editing) return;
    await fetch("/api/portal/workflows", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        workflowId: editing.id,
        delayDays: Number(editing.delayDays),
        channel: editing.channel,
        preventDuplicateDays: Number(editing.preventDuplicateDays),
        includeLoyaltyBenefit: editing.includeLoyaltyBenefit,
        loyaltyBenefitText: editing.loyaltyBenefitText,
        templateSubject: editing.template?.subject,
        templateBody: editing.template?.body,
      }),
    });
    setEditing(null);
    setBanner("Workflow timing, channel, loyalty offer, and message template updated.");
    await load();
  }

  async function triggerWorkflowNow(workflowId: string) {
    if (!triggerGuestId) return;
    setBusy(true);
    setBanner("");
    const res = await fetch("/api/portal/workflows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "TRIGGER_FOR_GUEST",
        workflowId,
        guestId: triggerGuestId,
        executeImmediately: true,
      }),
    });
    const json = await res.json();
    setBusy(false);
    if (res.ok) {
      const ex = json.execution;
      setBanner(
        `Execution ${ex.status}: ${
          ex.skipReason || "All workflow steps completed and recorded in history."
        }`
      );
      await load();
    }
  }

  async function scanDueCheckouts() {
    setBusy(true);
    const res = await fetch("/api/portal/workflows", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SCAN_DUE_CHECKOUTS" }),
    });
    const json = await res.json();
    setBusy(false);
    setBanner(`Checkout scan finished: ${JSON.stringify(json.scheduled)}`);
    await load();
  }

  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading retention workflows...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            Automated Guest Retention Engine
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Configure all 6 hospitality workflows, enforce POPIA consent &amp; duplicate guards, and audit step-by-step executions.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={triggerGuestId}
            onChange={(e) => setTriggerGuestId(e.target.value)}
            className="input-field w-56 py-2 text-xs"
          >
            {data.guests.map((g: any) => (
              <option key={g.id} value={g.id}>
                Test Guest: {g.fullName} ({g.marketingConsentStatus})
              </option>
            ))}
          </select>
          <button
            type="button"
            disabled={busy}
            onClick={scanDueCheckouts}
            className="btn-secondary py-2 text-xs"
          >
            <RefreshCcw className="h-3.5 w-3.5" /> Scan Due Checkouts
          </button>
        </div>
      </div>

      {data.emergencyStopStatus?.tenantStopped && (
        <div className="flex items-center gap-2 rounded-2xl border border-red-300 bg-red-50 px-5 py-3.5 text-sm text-red-800">
          <ShieldAlert className="h-5 w-5 shrink-0" />
          <span>
            <strong>Emergency Stop Active:</strong> {data.emergencyStopStatus.reason}
          </span>
        </div>
      )}

      {banner && (
        <div className="rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          {banner}
        </div>
      )}

      {/* 6 Preconfigured Workflows Grid */}
      <div className="grid gap-4 md:grid-cols-2">
        {data.workflows.map((wf: any) => (
          <div key={wf.id} className="card-surface flex flex-col justify-between p-5">
            <div>
              <div className="flex items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <h2 className="font-serif text-lg font-bold text-karoo-900">
                      {wf.name}
                    </h2>
                    <StatusBadge
                      status={wf.isActive ? "ACTIVE" : "PAUSED"}
                      label={wf.isActive ? "Active" : "Paused"}
                    />
                  </div>
                  <p className="mt-1 text-xs text-stone-600">{wf.description}</p>
                </div>
              </div>

              <div className="mt-4 flex flex-wrap gap-2 text-[11px] text-stone-600">
                <span className="rounded-lg bg-ivory-100 px-2.5 py-1">
                  Wait: <strong>{wf.delayDays}d</strong>
                </span>
                <span className="rounded-lg bg-ivory-100 px-2.5 py-1">
                  Channel: <strong>{wf.channel}</strong>
                </span>
                <span className="rounded-lg bg-ivory-100 px-2.5 py-1">
                  Dup Guard: <strong>{wf.preventDuplicateDays}d</strong>
                </span>
                <span className="rounded-lg bg-ivory-100 px-2.5 py-1">
                  Runs: <strong>{wf._count.executions}</strong>
                </span>
                {wf.includeLoyaltyBenefit && (
                  <span className="rounded-lg bg-terracotta-50 px-2.5 py-1 font-medium text-terracotta-600">
                    + Loyalty Benefit
                  </span>
                )}
              </div>
            </div>

            <div className="mt-5 flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3.5">
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => toggleWorkflow(wf)}
                  className="btn-secondary py-1.5 text-xs"
                >
                  {wf.isActive ? (
                    <>
                      <Pause className="h-3.5 w-3.5" /> Pause
                    </>
                  ) : (
                    <>
                      <Play className="h-3.5 w-3.5" /> Activate
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setEditing({ ...wf })}
                  className="btn-secondary py-1.5 text-xs"
                >
                  <Settings2 className="h-3.5 w-3.5" /> Configure
                </button>
              </div>
              <button
                type="button"
                disabled={busy}
                onClick={() => triggerWorkflowNow(wf.id)}
                className="btn-primary py-1.5 text-xs"
              >
                <Zap className="h-3.5 w-3.5" /> Run for Test Guest
              </button>
            </div>
          </div>
        ))}
      </div>

      {/* Execution History Table */}
      <div className="card-surface overflow-hidden">
        <div className="border-b border-stone-200 px-6 py-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Workflow Execution History ({data.executions.length})
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-5 py-3">Workflow</th>
                <th className="px-4 py-3">Guest</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Step Audit / Reason</th>
                <th className="px-4 py-3">Executed</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {data.executions.map((ex: any) => (
                <tr key={ex.id}>
                  <td className="px-5 py-3 text-xs font-semibold text-karoo-900">
                    {ex.workflow.name}
                  </td>
                  <td className="px-4 py-3 text-xs">
                    {ex.guest?.fullName || "—"}
                  </td>
                  <td className="px-4 py-3">
                    <StatusBadge status={ex.status} />
                  </td>
                  <td className="max-w-md px-4 py-3 text-xs text-stone-600">
                    {ex.skipReason
                      ? ex.skipReason
                      : Array.isArray(ex.stepLogs) && ex.stepLogs.length > 0
                      ? ex.stepLogs[ex.stepLogs.length - 1].detail
                      : "Scheduled"}
                  </td>
                  <td className="px-4 py-3 text-xs text-stone-400">
                    {formatDateTimeZA(ex.executedAt || ex.scheduledFor)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Edit Workflow Modal */}
      {editing && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={saveWorkflowConfig}
            className="max-h-[90vh] w-full max-w-xl space-y-4 overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl"
          >
            <h2 className="font-serif text-2xl font-bold text-karoo-900">
              Configure {editing.name}
            </h2>
            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Wait Period (Days)</label>
                <input
                  type="number"
                  min={0}
                  value={editing.delayDays}
                  onChange={(e) => setEditing({ ...editing, delayDays: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Channel</label>
                <select
                  value={editing.channel}
                  onChange={(e) => setEditing({ ...editing, channel: e.target.value })}
                  className="input-field text-xs"
                >
                  <option value="EMAIL">EMAIL</option>
                  <option value="WHATSAPP">WHATSAPP</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Dup Guard (Days)</label>
                <input
                  type="number"
                  min={1}
                  value={editing.preventDuplicateDays}
                  onChange={(e) =>
                    setEditing({ ...editing, preventDuplicateDays: e.target.value })
                  }
                  className="input-field text-xs"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-semibold">
              <input
                type="checkbox"
                checked={editing.includeLoyaltyBenefit}
                onChange={(e) =>
                  setEditing({ ...editing, includeLoyaltyBenefit: e.target.checked })
                }
              />
              Include Loyalty Benefit in Message
            </label>
            {editing.includeLoyaltyBenefit && (
              <input
                value={editing.loyaltyBenefitText || ""}
                onChange={(e) =>
                  setEditing({ ...editing, loyaltyBenefitText: e.target.value })
                }
                placeholder="e.g., 10% Returning Guest Direct Booking Discount"
                className="input-field text-xs"
              />
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold">Email Subject Template</label>
              <input
                value={editing.template?.subject || ""}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    template: { ...editing.template, subject: e.target.value },
                  })
                }
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Message Template Body</label>
              <textarea
                rows={6}
                value={editing.template?.body || ""}
                onChange={(e) =>
                  setEditing({
                    ...editing,
                    template: { ...editing.template, body: e.target.value },
                  })
                }
                className="input-field text-xs"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                <CheckCircle2 className="h-4 w-4" /> Save Configuration
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
