"use client";

import { useEffect, useState } from "react";
import { Sparkles, RefreshCcw, ShieldCheck, Clock, AlertCircle, TrendingUp } from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatZar } from "@/lib/format";

export default function PortalIntelligencePage() {
  const [intel, setIntel] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  async function load(refresh = false) {
    if (refresh) setRefreshing(true);
    else setLoading(true);
    const res = refresh
      ? await fetch("/api/portal/intelligence", { method: "POST" })
      : await fetch("/api/portal/intelligence");
    const json = await res.json();
    setIntel(json.intelligence || json.snapshot);
    setLoading(false);
    setRefreshing(false);
  }

  useEffect(() => {
    void load(false);
  }, []);

  if (loading || !intel) {
    return <div className="py-12 text-center text-sm text-stone-500">Running customer intelligence analysis...</div>;
  }

  const isRuleMode = intel.mode === "RULE_BASED_FALLBACK";

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            AI Customer Intelligence &amp; Retention Insights
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Actionable guest behaviour analytics with optional AI API enhancement and full zero-cost rule-based fallback.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <span className="badge border border-winelands-200 bg-winelands-50 text-winelands-800">
            Mode: {isRuleMode ? "Rule-Based Deterministic Fallback (Zero AI Cost)" : "External AI API Active"}
          </span>
          <button
            type="button"
            disabled={refreshing}
            onClick={() => load(true)}
            className="btn-primary py-2 text-xs"
          >
            <RefreshCcw className="h-3.5 w-3.5" />
            {refreshing ? "Analysing..." : "Run Fresh Analysis"}
          </button>
        </div>
      </div>

      {/* Grounding Disclaimer */}
      <div className="flex items-center gap-2 rounded-xl border border-stone-200 bg-white px-4 py-3 text-xs text-stone-600">
        <ShieldCheck className="h-4 w-4 shrink-0 text-winelands-700" />
        <span>{intel.disclaimer || "Strictly grounded in verified database records — never invents bookings or guarantees future behaviour."}</span>
      </div>

      {/* Executive Summary */}
      <div className="card-surface bg-gradient-to-br from-karoo-900 to-winelands-900 p-7 text-white">
        <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-widest text-terracotta-400">
          <Sparkles className="h-4 w-4" /> Monthly Management Summary ({intel.monthKey})
        </div>
        <p className="mt-3 text-base leading-relaxed text-stone-100">{intel.summary}</p>
        {intel.timingRecommendations && (
          <div className="mt-5 flex flex-wrap gap-4 border-t border-white/10 pt-4 text-xs text-winelands-100">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-terracotta-400" />
              Best Send Day: <strong>{intel.timingRecommendations.bestDayOfWeek}</strong>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <TrendingUp className="h-3.5 w-3.5 text-emerald-400" />
              Top Channel: <strong>{intel.timingRecommendations.bestChannel}</strong>
            </span>
          </div>
        )}
      </div>

      {/* Return Candidates (RFM Scoring) */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="card-surface overflow-hidden lg:col-span-7">
          <div className="border-b border-stone-200 px-6 py-4">
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Guests Most Likely to Return (RFM Propensity Score)
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-5 py-3">Guest</th>
                  <th className="px-4 py-3">Segment</th>
                  <th className="px-4 py-3">Stays / Spend</th>
                  <th className="px-4 py-3">Score</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {(intel.returnCandidates || []).map((c: any) => (
                  <tr key={c.guestId}>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-karoo-900">{c.fullName}</p>
                      <p className="text-[11px] text-stone-500">{c.rationale}</p>
                    </td>
                    <td className="px-4 py-3 text-xs">{c.segmentLabel}</td>
                    <td className="px-4 py-3 text-xs">
                      {c.totalStays} stays • {formatZar(c.totalSpendZar)}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-winelands-50 px-2.5 py-0.5 text-xs font-bold text-winelands-800">
                        {c.returnLikelihoodScore}/100
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Inactive Segments & Retention Opportunities */}
        <div className="space-y-5 lg:col-span-5">
          <div className="card-surface p-6">
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Inactive Customer Segments
            </h2>
            <div className="mt-3 space-y-2.5">
              {(intel.inactiveSegments || []).map((s: any) => (
                <div key={s.label} className="rounded-xl bg-ivory-50 p-3 text-xs">
                  <div className="flex justify-between font-semibold text-karoo-900">
                    <span>{s.label}</span>
                    <span>
                      {s.count} guests ({s.consentedCount} consented)
                    </span>
                  </div>
                  <p className="mt-1 text-stone-500">{s.recommendedAction}</p>
                </div>
              ))}
            </div>
          </div>

          <div className="card-surface p-6">
            <div className="flex items-center gap-2">
              <AlertCircle className="h-5 w-5 text-terracotta-600" />
              <h2 className="font-serif text-xl font-bold text-karoo-900">
                Recurring Complaint Themes &amp; Feedback
              </h2>
            </div>
            <p className="mt-2 text-xs text-stone-600">{intel.feedbackSummary}</p>
            <div className="mt-3 space-y-2">
              {(intel.complaintThemes || []).length === 0 ? (
                <p className="text-xs text-emerald-700">No recurring negative complaint themes detected.</p>
              ) : (
                intel.complaintThemes.map((t: any) => (
                  <div key={t.theme} className="rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs">
                    <div className="flex justify-between font-semibold text-amber-900">
                      <span>{t.theme}</span>
                      <span>{t.mentions} mention(s) • {t.severity}</span>
                    </div>
                    <p className="mt-1 text-amber-800">{t.suggestedFix}</p>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Suggested Personalised Communications */}
      <div className="card-surface p-6">
        <h2 className="font-serif text-xl font-bold text-karoo-900">
          Suggested Personalised Communications (Consented Guests Only)
        </h2>
        <div className="mt-4 grid gap-4 md:grid-cols-2">
          {(intel.communicationSuggestions || []).map((s: any, i: number) => (
            <div key={i} className="rounded-2xl border border-stone-200 bg-ivory-50 p-4 text-xs">
              <div className="flex items-center justify-between">
                <span className="font-bold text-karoo-900">{s.guestName}</span>
                <StatusBadge status={s.segment} label={`${s.suggestedChannel} • ${s.segment}`} />
              </div>
              <p className="mt-1.5 font-semibold text-stone-800">{s.suggestedSubject}</p>
              <p className="mt-1 text-stone-600">{s.suggestedMessage}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
