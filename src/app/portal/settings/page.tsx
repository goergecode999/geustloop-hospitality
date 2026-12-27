"use client";

import { useEffect, useState } from "react";
import { ShieldCheck, AlertOctagon, Save, CheckCircle2 } from "lucide-react";

export default function PortalSettingsPage() {
  const [org, setOrg] = useState<any>(null);
  const [adapters, setAdapters] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    const res = await fetch("/api/portal/settings");
    const json = await res.json();
    setOrg(json.organization);
    setAdapters(json.adapters || []);
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function saveSettings(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setBanner("");
    const res = await fetch("/api/portal/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: org.name,
        email: org.email,
        phone: org.phone,
        website: org.website,
        city: org.city,
        province: org.province,
        defaultOtaCommissionPct: Number(org.defaultOtaCommissionPct),
        dataRetentionDays: Number(org.dataRetentionDays),
        whatsappMode: org.whatsappMode,
        whatsappPhoneId: org.whatsappPhoneId,
        dpaText: org.dpaText,
        privacyNoticeText: org.privacyNoticeText,
        acceptDpa: true,
      }),
    });
    setSaving(false);
    if (res.ok) {
      setBanner("Property profile, POPIA Data Processing Agreement, and retention settings saved.");
      await load();
    }
  }

  async function toggleOutboundPause() {
    const res = await fetch("/api/portal/settings", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ outboundMarketingPaused: !org.outboundMarketingPaused }),
    });
    if (res.ok) {
      setBanner(
        !org.outboundMarketingPaused
          ? "Tenant Emergency Outbound Stop ACTIVATED. All marketing workflows paused."
          : "Tenant outbound marketing resumed."
      );
      await load();
    }
  }

  if (loading || !org) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading settings...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-karoo-900">
          Account Settings &amp; POPIA Compliance
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Configure establishment details, OTA commission benchmark, POPIA Data Processing Agreement, privacy notice, and emergency outbound controls.
        </p>
      </div>

      {banner && (
        <div className="flex items-center gap-2 rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          <CheckCircle2 className="h-4 w-4 shrink-0" />
          <span>{banner}</span>
        </div>
      )}

      {/* Emergency Marketing Pause Switch */}
      <div
        className={`card-surface flex flex-wrap items-center justify-between gap-4 border-2 p-6 ${
          org.outboundMarketingPaused ? "border-red-400 bg-red-50/70" : "border-stone-200"
        }`}
      >
        <div className="flex items-start gap-3">
          <AlertOctagon
            className={`mt-0.5 h-5 w-5 ${
              org.outboundMarketingPaused ? "text-red-600" : "text-winelands-700"
            }`}
          />
          <div>
            <h2 className="font-serif text-lg font-bold text-karoo-900">
              Property Outbound Marketing Emergency Switch
            </h2>
            <p className="text-xs text-stone-600">
              Immediately pause all automated campaigns and outbound marketing emails/WhatsApp for {org.name}.
            </p>
          </div>
        </div>
        <button
          type="button"
          onClick={toggleOutboundPause}
          className={org.outboundMarketingPaused ? "btn-primary text-xs" : "btn-danger text-xs"}
        >
          {org.outboundMarketingPaused ? "Resume Property Marketing" : "Pause All Outbound Marketing"}
        </button>
      </div>

      <form onSubmit={saveSettings} className="grid gap-6 lg:grid-cols-2">
        <div className="card-surface space-y-4 p-6">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Establishment Profile &amp; Revenue Benchmarks
          </h2>
          <div className="grid gap-3 sm:grid-cols-2">
            <div>
              <label className="mb-1 block text-xs font-semibold">Establishment Name</label>
              <input
                value={org.name}
                onChange={(e) => setOrg({ ...org, name: e.target.value })}
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Contact Email</label>
              <input
                type="email"
                value={org.email}
                onChange={(e) => setOrg({ ...org, email: e.target.value })}
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Telephone</label>
              <input
                value={org.phone || ""}
                onChange={(e) => setOrg({ ...org, phone: e.target.value })}
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">City</label>
              <input
                value={org.city || ""}
                onChange={(e) => setOrg({ ...org, city: e.target.value })}
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                3rd-Party OTA Commission Benchmark (%)
              </label>
              <input
                type="number"
                step="0.5"
                min={0}
                max={50}
                value={org.defaultOtaCommissionPct}
                onChange={(e) =>
                  setOrg({ ...org, defaultOtaCommissionPct: e.target.value })
                }
                className="input-field text-xs"
              />
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                POPIA Data Retention Period (Days)
              </label>
              <input
                type="number"
                min={30}
                max={3650}
                value={org.dataRetentionDays}
                onChange={(e) => setOrg({ ...org, dataRetentionDays: e.target.value })}
                className="input-field text-xs"
              />
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">WhatsApp Communication Mode</label>
            <select
              value={org.whatsappMode}
              onChange={(e) => setOrg({ ...org, whatsappMode: e.target.value })}
              className="input-field text-xs"
            >
              <option value="CLICK_TO_CHAT">Manual Click-to-Chat Mode (No API Credentials Required)</option>
              <option value="OFFICIAL_API">Official Meta WhatsApp Business Cloud API</option>
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Optional WhatsApp Phone Number ID (Cloud API)
            </label>
            <input
              value={org.whatsappPhoneId || ""}
              onChange={(e) => setOrg({ ...org, whatsappPhoneId: e.target.value })}
              placeholder="Only required when using Official Cloud API"
              className="input-field text-xs"
            />
          </div>
        </div>

        <div className="card-surface space-y-4 p-6">
          <div className="flex items-center gap-2">
            <ShieldCheck className="h-5 w-5 text-winelands-700" />
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              POPIA Data Processing Agreement &amp; Privacy Notice
            </h2>
          </div>
          <p className="text-xs text-stone-500">
            Role separation: <strong>{org.name}</strong> is the Responsible Party and{" "}
            <strong>GuestLoop Hospitality Solutions</strong> is the Authorised Operator.
          </p>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Data Processing Agreement (DPA)
            </label>
            <textarea
              rows={5}
              value={org.dpaText || ""}
              onChange={(e) => setOrg({ ...org, dpaText: e.target.value })}
              className="input-field text-xs"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">
              Guest Privacy Notice (POPIA Section 18)
            </label>
            <textarea
              rows={4}
              value={org.privacyNoticeText || ""}
              onChange={(e) => setOrg({ ...org, privacyNoticeText: e.target.value })}
              className="input-field text-xs"
            />
          </div>
          <button type="submit" disabled={saving} className="btn-primary w-full">
            <Save className="h-4 w-4" /> {saving ? "Saving..." : "Save Settings & Confirm POPIA DPA"}
          </button>
        </div>
      </form>
    </div>
  );
}
