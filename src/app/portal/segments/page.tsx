"use client";

import { useEffect, useState } from "react";
import { Layers, Plus, Users, ShieldCheck } from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatDateZA, formatZar } from "@/lib/format";

export default function PortalSegmentsPage() {
  const [segments, setSegments] = useState<any[]>([]);
  const [selected, setSelected] = useState<any | null>(null);
  const [guests, setGuests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  const [customName, setCustomName] = useState("");
  const [customDesc, setCustomDesc] = useState("");
  const [rules, setRules] = useState({
    minStays: "1",
    minNights: "2",
    marketingConsent: "OPTED_IN",
    inactiveDays: "90",
    travellerType: "",
    isVip: "",
  });
  const [saving, setSaving] = useState(false);

  async function loadSegments(selectId?: string) {
    setLoading(true);
    const url = selectId ? `/api/portal/segments?segmentId=${selectId}` : "/api/portal/segments";
    const res = await fetch(url);
    const data = await res.json();
    setSegments(data.segments || []);
    if (data.selectedSegment) setSelected(data.selectedSegment);
    if (data.guests) setGuests(data.guests);
    setLoading(false);
  }

  useEffect(() => {
    void loadSegments();
  }, []);

  async function viewSegment(segId: string) {
    const res = await fetch(`/api/portal/segments?segmentId=${segId}`);
    const data = await res.json();
    setSelected(data.selectedSegment);
    setGuests(data.guests || []);
  }

  async function saveCustomSegment(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    const rulePayload: any = {};
    if (rules.minStays) rulePayload.minStays = Number(rules.minStays);
    if (rules.minNights) rulePayload.minNights = Number(rules.minNights);
    if (rules.marketingConsent) rulePayload.marketingConsent = rules.marketingConsent;
    if (rules.inactiveDays) rulePayload.inactiveDays = Number(rules.inactiveDays);
    if (rules.travellerType) rulePayload.travellerTypes = [rules.travellerType];
    if (rules.isVip === "true") rulePayload.isVip = true;

    const res = await fetch("/api/portal/segments", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        name: customName,
        description: customDesc,
        rules: rulePayload,
      }),
    });
    setSaving(false);
    if (res.ok) {
      const data = await res.json();
      setCustomName("");
      setCustomDesc("");
      await loadSegments(data.segment.id);
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-karoo-900">
          Intelligent Guest Segmentation
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          12 automated hospitality segments plus a custom rule builder showing exact POPIA marketing-eligible guest counts.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        {/* Left: Segment List + Custom Builder */}
        <div className="space-y-5 lg:col-span-5">
          <div className="card-surface p-5">
            <div className="flex items-center gap-2 text-winelands-700">
              <Layers className="h-5 w-5" />
              <h2 className="font-serif text-xl font-bold text-karoo-900">
                System &amp; Custom Segments ({segments.length})
              </h2>
            </div>
            <div className="mt-4 max-h-[440px] space-y-2 overflow-y-auto pr-1">
              {loading ? (
                <p className="text-xs text-stone-500">Evaluating guest database...</p>
              ) : (
                segments.map((s) => (
                  <button
                    key={s.id}
                    type="button"
                    onClick={() => viewSegment(s.id)}
                    className={`flex w-full items-center justify-between rounded-xl border p-3 text-left transition ${
                      selected?.id === s.id
                        ? "border-winelands-700 bg-winelands-50"
                        : "border-stone-200 bg-white hover:bg-ivory-50"
                    }`}
                  >
                    <div className="min-w-0 pr-3">
                      <div className="flex items-center gap-2">
                        <p className="truncate text-sm font-semibold text-karoo-900">
                          {s.name}
                        </p>
                        <span className="rounded bg-stone-100 px-1.5 py-0.5 text-[10px] font-semibold text-stone-500">
                          {s.type}
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-stone-500">
                        {s.description}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-base font-bold text-winelands-700">{s.guestCount}</p>
                      <p className="text-[10px] text-emerald-700">
                        {s.marketingEligibleCount} consented
                      </p>
                    </div>
                  </button>
                ))
              )}
            </div>
          </div>

          {/* Custom Segment Builder */}
          <form onSubmit={saveCustomSegment} className="card-surface space-y-3.5 p-5">
            <div className="flex items-center gap-2">
              <Plus className="h-4 w-4 text-terracotta-600" />
              <h2 className="font-serif text-lg font-bold text-karoo-900">
                Custom Segment Filter Builder
              </h2>
            </div>
            <p className="text-xs text-stone-500">
              Example: Stayed before + at least 2 nights + valid POPIA consent + inactive 90+ days.
            </p>
            <input
              required
              value={customName}
              onChange={(e) => setCustomName(e.target.value)}
              placeholder="Segment name (e.g., Winter Direct Win-Back)"
              className="input-field text-xs"
            />
            <input
              value={customDesc}
              onChange={(e) => setCustomDesc(e.target.value)}
              placeholder="Description"
              className="input-field text-xs"
            />
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Min Previous Stays</label>
                <input
                  type="number"
                  min={0}
                  value={rules.minStays}
                  onChange={(e) => setRules({ ...rules, minStays: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Min Nights Stayed</label>
                <input
                  type="number"
                  min={1}
                  value={rules.minNights}
                  onChange={(e) => setRules({ ...rules, minNights: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Inactive At Least (Days)</label>
                <input
                  type="number"
                  min={0}
                  value={rules.inactiveDays}
                  onChange={(e) => setRules({ ...rules, inactiveDays: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold">POPIA Consent</label>
                <select
                  value={rules.marketingConsent}
                  onChange={(e) => setRules({ ...rules, marketingConsent: e.target.value })}
                  className="input-field text-xs"
                >
                  <option value="">Any Consent</option>
                  <option value="OPTED_IN">OPTED_IN Only</option>
                  <option value="UNKNOWN">UNKNOWN</option>
                  <option value="OPTED_OUT">OPTED_OUT</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold">Traveller Type</label>
                <select
                  value={rules.travellerType}
                  onChange={(e) => setRules({ ...rules, travellerType: e.target.value })}
                  className="input-field text-xs"
                >
                  <option value="">Any Traveller</option>
                  <option value="HOLIDAY">Holiday</option>
                  <option value="BUSINESS">Business</option>
                  <option value="CORPORATE">Corporate</option>
                  <option value="FAMILY">Family</option>
                  <option value="COUPLE">Couple</option>
                </select>
              </div>
              <div>
                <label className="mb-1 block text-[11px] font-semibold">VIP Status</label>
                <select
                  value={rules.isVip}
                  onChange={(e) => setRules({ ...rules, isVip: e.target.value })}
                  className="input-field text-xs"
                >
                  <option value="">All Guests</option>
                  <option value="true">VIPs Only</option>
                </select>
              </div>
            </div>
            <button type="submit" disabled={saving} className="btn-primary w-full py-2 text-xs">
              {saving ? "Creating Segment..." : "Save & Evaluate Custom Segment"}
            </button>
          </form>
        </div>

        {/* Right: Matching Guests Preview */}
        <div className="card-surface overflow-hidden lg:col-span-7">
          <div className="flex items-center justify-between border-b border-stone-200 px-6 py-4">
            <div>
              <h2 className="font-serif text-xl font-bold text-karoo-900">
                {selected ? selected.name : "Select a Segment to Inspect Matching Guests"}
              </h2>
              {selected && (
                <p className="text-xs text-stone-500">
                  {guests.length} matching guest(s) •{" "}
                  {guests.filter((g) => g.marketingConsentStatus === "OPTED_IN").length} POPIA
                  marketing-eligible
                </p>
              )}
            </div>
            <Users className="h-5 w-5 text-winelands-700" />
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-5 py-3">Guest</th>
                  <th className="px-4 py-3">Stays</th>
                  <th className="px-4 py-3">Spend</th>
                  <th className="px-4 py-3">Last Stay</th>
                  <th className="px-4 py-3">POPIA Consent</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {!selected ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-xs text-stone-500">
                      Click any segment on the left to view its live matched guest cohort.
                    </td>
                  </tr>
                ) : guests.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-5 py-12 text-center text-xs text-stone-500">
                      No guests currently match this segment&apos;s filter criteria.
                    </td>
                  </tr>
                ) : (
                  guests.map((g) => (
                    <tr key={g.id}>
                      <td className="px-5 py-3">
                        <p className="font-semibold text-karoo-900">{g.fullName}</p>
                        <p className="text-xs text-stone-500">{g.email || g.phone}</p>
                      </td>
                      <td className="px-4 py-3 text-xs font-semibold">{g.totalStays}</td>
                      <td className="px-4 py-3 text-xs font-semibold">
                        {formatZar(g.totalSpendZar)}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-500">
                        {formatDateZA(g.lastCheckoutDate)}
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={g.marketingConsentStatus} />
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
