"use client";

import { useEffect, useState } from "react";
import {
  Mail,
  MessageCircle,
  Send,
  ExternalLink,
  CheckCircle2,
  Bell,
  Plus,
  ShieldAlert,
} from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatDateTimeZA } from "@/lib/format";

export default function PortalCommunicationsPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [tab, setTab] = useState<"direct" | "campaigns" | "internal">("direct");
  const [banner, setBanner] = useState("");
  const [manualWaLink, setManualWaLink] = useState<string | null>(null);

  const [directForm, setDirectForm] = useState({
    guestId: "",
    channel: "EMAIL",
    subject: "Warm greetings from our hospitality team",
    body: "Dear {{guest_name}},\n\nThank you for staying with {{property_name}}. Reply anytime to check direct availability for your next visit!",
    isMarketing: false,
  });

  const [campForm, setCampForm] = useState({
    name: "",
    channel: "EMAIL",
    segmentId: "",
    subject: "A returning guest invitation from {{property_name}}",
    body: "Dear {{guest_name}},\n\nWe would love to welcome you back to {{property_name}}! Book directly with us for our best rate.\n\nUnsubscribe: {{unsubscribe_url}}",
  });

  const [taskForm, setTaskForm] = useState({
    title: "",
    guestId: "",
    priority: "MEDIUM",
    dueDate: new Date(Date.now() + 2 * 86400000).toISOString().slice(0, 10),
  });

  async function load() {
    setLoading(true);
    const res = await fetch("/api/portal/communications");
    const json = await res.json();
    setData(json);
    if (!directForm.guestId && json.guests?.[0]) {
      setDirectForm((f) => ({ ...f, guestId: json.guests[0].id }));
    }
    if (!campForm.segmentId && json.segments?.[0]) {
      setCampForm((c) => ({ ...c, segmentId: json.segments[0].id }));
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function sendDirect(e: React.FormEvent) {
    e.preventDefault();
    setBanner("");
    setManualWaLink(null);
    const res = await fetch("/api/portal/communications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "SEND_DIRECT", ...directForm }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner(json.error || "Could not send message");
      return;
    }
    const r = json.result;
    if (r.blocked) {
      setBanner(`Blocked: ${r.reason}`);
    } else if (r.clickToChatUrl) {
      setManualWaLink(r.clickToChatUrl);
      setBanner("WhatsApp message logged and Click-to-Chat link prepared!");
    } else {
      setBanner(`Email dispatched (${r.status} via ${r.deliveryMode}) and logged in guest history.`);
    }
    await load();
  }

  async function launchCampaign(e: React.FormEvent) {
    e.preventDefault();
    setBanner("");
    const res = await fetch("/api/portal/communications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_AND_LAUNCH_CAMPAIGN",
        ...campForm,
        sendNow: true,
      }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner(json.error || "Campaign failed");
      return;
    }
    setBanner(
      `Campaign "${campForm.name}" completed: ${json.summary.sentCount} sent, ${json.summary.blockedCount} automatically suppressed by POPIA consent or emergency switch.`
    );
    setCampForm({ ...campForm, name: "" });
    await load();
  }

  async function createTask(e: React.FormEvent) {
    e.preventDefault();
    await fetch("/api/portal/communications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_TASK", ...taskForm }),
    });
    setTaskForm({ ...taskForm, title: "" });
    await load();
  }

  async function completeTask(taskId: string) {
    await fetch("/api/portal/communications", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "UPDATE_TASK_STATUS", taskId, status: "COMPLETED" }),
    });
    await load();
  }

  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading communication centre...</div>;
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            Guest Communication Centre
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Email templates &amp; campaigns, official WhatsApp Business Platform adapter + Click-to-Chat fallback, and internal staff follow-ups.
          </p>
        </div>
        <div className="flex gap-2 text-xs">
          <span className="badge border border-stone-200 bg-white text-stone-700">
            Email: {data.smtpConfigured ? "SMTP Live" : "Internal Outbox Mode"}
          </span>
          <span className="badge border border-emerald-200 bg-emerald-50 text-emerald-800">
            WhatsApp: {data.whatsappApiConfigured ? "Cloud API Active" : "Click-to-Chat Mode"}
          </span>
        </div>
      </div>

      {banner && (
        <div className="rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          {banner}
          {manualWaLink && (
            <a
              href={manualWaLink}
              target="_blank"
              rel="noreferrer"
              className="ml-3 inline-flex items-center gap-1 font-bold text-emerald-700 underline"
            >
              Open WhatsApp Click-to-Chat <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
        </div>
      )}

      {/* Tabs */}
      <div className="flex gap-2 border-b border-stone-200 pb-2">
        {[
          { id: "direct", label: "1-to-1 Email & WhatsApp" },
          { id: "campaigns", label: "Campaigns & Templates" },
          { id: "internal", label: "Internal Tasks & Notifications" },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setTab(t.id as any)}
            className={`rounded-xl px-4 py-2 text-xs font-semibold transition ${
              tab === t.id
                ? "bg-winelands-700 text-white"
                : "bg-white text-stone-600 hover:bg-stone-100"
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === "direct" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={sendDirect} className="card-surface space-y-4 p-6 lg:col-span-5">
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Direct Guest Message (Email / WhatsApp)
            </h2>
            <div>
              <label className="mb-1 block text-xs font-semibold">Select Guest</label>
              <select
                value={directForm.guestId}
                onChange={(e) => setDirectForm({ ...directForm, guestId: e.target.value })}
                className="input-field text-xs"
              >
                {data.guests.map((g: any) => (
                  <option key={g.id} value={g.id}>
                    {g.fullName} ({g.marketingConsentStatus}) — {g.email || g.phone}
                  </option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Channel</label>
                <select
                  value={directForm.channel}
                  onChange={(e) => setDirectForm({ ...directForm, channel: e.target.value })}
                  className="input-field text-xs"
                >
                  <option value="EMAIL">Email</option>
                  <option value="WHATSAPP">WhatsApp</option>
                </select>
              </div>
              <div className="flex items-end pb-2">
                <label className="flex items-center gap-2 text-xs font-medium">
                  <input
                    type="checkbox"
                    checked={directForm.isMarketing}
                    onChange={(e) =>
                      setDirectForm({ ...directForm, isMarketing: e.target.checked })
                    }
                  />
                  Marketing message (enforce POPIA)
                </label>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Load Template</label>
              <select
                onChange={(e) => {
                  const tpl = data.templates.find((x: any) => x.id === e.target.value);
                  if (tpl) {
                    setDirectForm({
                      ...directForm,
                      channel: tpl.channel,
                      subject: tpl.subject || directForm.subject,
                      body: tpl.body,
                    });
                  }
                }}
                className="input-field text-xs"
              >
                <option value="">Choose a saved template...</option>
                {data.templates.map((tpl: any) => (
                  <option key={tpl.id} value={tpl.id}>
                    [{tpl.channel}] {tpl.name}
                  </option>
                ))}
              </select>
            </div>
            {directForm.channel === "EMAIL" && (
              <div>
                <label className="mb-1 block text-xs font-semibold">Subject</label>
                <input
                  value={directForm.subject}
                  onChange={(e) => setDirectForm({ ...directForm, subject: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
            )}
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Message Body (supports {"{{guest_name}}"}, {"{{property_name}}"}, {"{{loyalty_points}}"})
              </label>
              <textarea
                rows={5}
                required
                value={directForm.body}
                onChange={(e) => setDirectForm({ ...directForm, body: e.target.value })}
                className="input-field text-xs"
              />
            </div>
            <button type="submit" className="btn-primary w-full">
              <Send className="h-4 w-4" /> Send / Prepare Communication
            </button>
          </form>

          <div className="card-surface overflow-hidden lg:col-span-7">
            <div className="border-b border-stone-200 px-6 py-4">
              <h2 className="font-serif text-xl font-bold text-karoo-900">
                Unified Communication History ({data.logs.length})
              </h2>
            </div>
            <div className="max-h-[560px] divide-y divide-stone-100 overflow-y-auto px-6 py-3">
              {data.logs.map((l: any) => (
                <div key={l.id} className="py-3.5 text-xs">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold text-karoo-900">
                      {l.channel === "WHATSAPP" ? (
                        <MessageCircle className="h-4 w-4 text-emerald-600" />
                      ) : (
                        <Mail className="h-4 w-4 text-winelands-700" />
                      )}
                      <span>{l.guest?.fullName || "Guest"}</span>
                      <span className="font-normal text-stone-400">
                        ({l.direction} • {l.deliveryMode})
                      </span>
                    </div>
                    <StatusBadge status={l.status} />
                  </div>
                  {l.subject && <p className="mt-1 font-medium text-stone-700">{l.subject}</p>}
                  <p className="mt-1 whitespace-pre-line text-stone-600">{l.body}</p>
                  {l.errorMessage && (
                    <p className="mt-1 text-red-600">{l.errorMessage}</p>
                  )}
                  <div className="mt-1.5 flex items-center justify-between text-[11px] text-stone-400">
                    <span>{formatDateTimeZA(l.sentAt)}</span>
                    {l.clickToChatUrl && (
                      <a
                        href={l.clickToChatUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 font-semibold text-emerald-700 hover:underline"
                      >
                        Open wa.me Link <ExternalLink className="h-3 w-3" />
                      </a>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "campaigns" && (
        <div className="grid gap-6 lg:grid-cols-12">
          <form onSubmit={launchCampaign} className="card-surface space-y-4 p-6 lg:col-span-5">
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Create &amp; Launch Segmented Campaign
            </h2>
            <p className="flex items-center gap-1.5 text-xs text-stone-500">
              <ShieldAlert className="h-4 w-4 text-winelands-700" />
              Automatically skips OPTED_OUT &amp; UNKNOWN consent guests to keep your property POPIA compliant.
            </p>
            <input
              required
              value={campForm.name}
              onChange={(e) => setCampForm({ ...campForm, name: e.target.value })}
              placeholder="Campaign name (e.g., Heritage Weekend Direct Offer)"
              className="input-field text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <select
                value={campForm.channel}
                onChange={(e) => setCampForm({ ...campForm, channel: e.target.value })}
                className="input-field text-xs"
              >
                <option value="EMAIL">Email Campaign</option>
                <option value="WHATSAPP">WhatsApp Campaign</option>
              </select>
              <select
                value={campForm.segmentId}
                onChange={(e) => setCampForm({ ...campForm, segmentId: e.target.value })}
                className="input-field text-xs"
              >
                {data.segments.map((s: any) => (
                  <option key={s.id} value={s.id}>{s.name}</option>
                ))}
              </select>
            </div>
            {campForm.channel === "EMAIL" && (
              <input
                value={campForm.subject}
                onChange={(e) => setCampForm({ ...campForm, subject: e.target.value })}
                placeholder="Email subject"
                className="input-field text-xs"
              />
            )}
            <textarea
              rows={6}
              required
              value={campForm.body}
              onChange={(e) => setCampForm({ ...campForm, body: e.target.value })}
              className="input-field text-xs"
            />
            <button type="submit" className="btn-primary w-full">
              <Send className="h-4 w-4" /> Launch Campaign to Consented Segment Guests
            </button>
          </form>

          <div className="card-surface overflow-hidden lg:col-span-7">
            <div className="border-b border-stone-200 px-6 py-4">
              <h2 className="font-serif text-xl font-bold text-karoo-900">
                Campaign Performance History ({data.campaigns.length})
              </h2>
            </div>
            <div className="divide-y divide-stone-100">
              {data.campaigns.map((c: any) => (
                <div key={c.id} className="flex flex-wrap items-center justify-between gap-4 px-6 py-4">
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-karoo-900">{c.name}</p>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="mt-0.5 text-xs text-stone-500">
                      {c.channel} • Segment: {c.segment?.name || "Custom"} • Sent: {c.sentCount} /
                      Delivered: {c.deliveredCount} / Engaged: {c.openedCount + c.respondedCount}
                    </p>
                  </div>
                  <span className="text-xs text-stone-400">{formatDateTimeZA(c.createdAt)}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {tab === "internal" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="card-surface p-6">
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Staff Follow-Up Tasks ({data.tasks.length})
            </h2>
            <form onSubmit={createTask} className="mt-4 flex flex-wrap gap-2">
              <input
                required
                value={taskForm.title}
                onChange={(e) => setTaskForm({ ...taskForm, title: e.target.value })}
                placeholder="New follow-up reminder task..."
                className="input-field flex-1 py-1.5 text-xs"
              />
              <select
                value={taskForm.priority}
                onChange={(e) => setTaskForm({ ...taskForm, priority: e.target.value })}
                className="input-field w-28 py-1.5 text-xs"
              >
                <option value="LOW">LOW</option>
                <option value="MEDIUM">MEDIUM</option>
                <option value="HIGH">HIGH</option>
                <option value="URGENT">URGENT</option>
              </select>
              <button type="submit" className="btn-primary py-1.5 text-xs">
                <Plus className="h-3.5 w-3.5" /> Add
              </button>
            </form>
            <div className="mt-4 space-y-2.5">
              {data.tasks.map((t: any) => (
                <div
                  key={t.id}
                  className="flex items-center justify-between rounded-xl border border-stone-200 px-4 py-3 text-xs"
                >
                  <div>
                    <p className={`font-semibold ${t.status === "COMPLETED" ? "line-through text-stone-400" : "text-karoo-900"}`}>
                      {t.title}
                    </p>
                    <p className="text-stone-500">
                      {t.guest?.fullName ? `Guest: ${t.guest.fullName} • ` : ""}
                      Assigned: {t.assignedTo?.fullName || "Staff"}
                    </p>
                  </div>
                  <div className="flex items-center gap-2">
                    <StatusBadge status={t.priority} />
                    {t.status !== "COMPLETED" && (
                      <button
                        type="button"
                        onClick={() => completeTask(t.id)}
                        className="rounded-lg bg-emerald-50 p-1.5 text-emerald-700 hover:bg-emerald-100"
                        title="Mark complete"
                      >
                        <CheckCircle2 className="h-4 w-4" />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="card-surface p-6">
            <div className="flex items-center gap-2">
              <Bell className="h-5 w-5 text-terracotta-600" />
              <h2 className="font-serif text-xl font-bold text-karoo-900">
                Internal Notifications ({data.notifications.length})
              </h2>
            </div>
            <div className="mt-4 space-y-2.5">
              {data.notifications.map((n: any) => (
                <div
                  key={n.id}
                  className={`rounded-xl border p-3.5 text-xs ${
                    n.isRead ? "border-stone-100 bg-white" : "border-winelands-200 bg-winelands-50/50"
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <p className="font-semibold text-karoo-900">{n.title}</p>
                    <span className="text-[10px] text-stone-400">{formatDateTimeZA(n.createdAt)}</span>
                  </div>
                  <p className="mt-1 text-stone-600">{n.message}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
