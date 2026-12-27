"use client";

import { useEffect, useState } from "react";
import { Star, AlertTriangle, Plus } from "lucide-react";
import { KpiCard, StatusBadge } from "@/components/ui";
import { formatDateTimeZA } from "@/lib/format";

export default function PortalFeedbackPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [banner, setBanner] = useState("");
  const [form, setForm] = useState({
    guestId: "",
    rating: "5",
    title: "",
    comment: "",
    categoryTags: "Hospitality",
  });

  async function load() {
    setLoading(true);
    const res = await fetch("/api/portal/feedback");
    const json = await res.json();
    setData(json);
    if (!form.guestId && json.guests?.[0]) {
      setForm((f) => ({ ...f, guestId: json.guests[0].id }));
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function submitFeedback(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/portal/feedback", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        guestId: form.guestId,
        rating: Number(form.rating),
        title: form.title,
        comment: form.comment,
        categoryTags: form.categoryTags
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      }),
    });
    if (res.ok) {
      setForm({ ...form, title: "", comment: "" });
      setBanner("Guest feedback recorded. Negative scores (1–3) automatically alert management.");
      await load();
    }
  }

  async function updateFollowUp(feedbackId: string, followUpStatus: string, managementNotes?: string) {
    await fetch("/api/portal/feedback", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ feedbackId, followUpStatus, managementNotes }),
    });
    await load();
  }

  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading guest feedback...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-karoo-900">
          Customer Feedback &amp; Service Recovery
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Capture post-stay satisfaction, detect negative experiences immediately, and track management follow-up to resolution.
        </p>
      </div>

      {banner && (
        <div className="rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          {banner}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-4">
        <KpiCard title="Total Feedback Entries" value={String(data.summary.total)} />
        <KpiCard title="Average Rating" value={`${data.summary.avgRating} / 5`} accent="green" />
        <KpiCard
          title="Flagged Complaints"
          value={String(data.summary.complaintsCount)}
          subtitle={`${data.summary.openComplaints} open for management follow-up`}
          accent="red"
        />
        <KpiCard
          title="Positive / Neutral / Negative"
          value={`${data.summary.positive} / ${data.summary.neutral} / ${data.summary.negative}`}
        />
      </div>

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={submitFeedback} className="card-surface space-y-3.5 p-6 lg:col-span-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Log Guest Feedback
          </h2>
          <div>
            <label className="mb-1 block text-xs font-semibold">Guest *</label>
            <select
              value={form.guestId}
              onChange={(e) => setForm({ ...form, guestId: e.target.value })}
              className="input-field text-xs"
            >
              {data.guests.map((g: any) => (
                <option key={g.id} value={g.id}>{g.fullName}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Satisfaction Rating (1–5)</label>
            <select
              value={form.rating}
              onChange={(e) => setForm({ ...form, rating: e.target.value })}
              className="input-field text-xs"
            >
              <option value="5">5 — Excellent</option>
              <option value="4">4 — Very Good</option>
              <option value="3">3 — Neutral / Minor Issue</option>
              <option value="2">2 — Negative Experience (Alerts Management)</option>
              <option value="1">1 — Urgent Complaint (Alerts Management)</option>
            </select>
          </div>
          <input
            value={form.title}
            onChange={(e) => setForm({ ...form, title: e.target.value })}
            placeholder="Headline summary"
            className="input-field text-xs"
          />
          <textarea
            required
            rows={4}
            value={form.comment}
            onChange={(e) => setForm({ ...form, comment: e.target.value })}
            placeholder="Guest feedback or complaint details..."
            className="input-field text-xs"
          />
          <input
            value={form.categoryTags}
            onChange={(e) => setForm({ ...form, categoryTags: e.target.value })}
            placeholder="Tags (comma separated, e.g., Wi-Fi, Breakfast, Check-In)"
            className="input-field text-xs"
          />
          <button type="submit" className="btn-primary w-full py-2 text-xs">
            <Plus className="h-4 w-4" /> Record Feedback
          </button>
        </form>

        <div className="space-y-3 lg:col-span-8">
          {data.feedbacks.map((f: any) => (
            <div
              key={f.id}
              className={`card-surface p-5 ${
                f.isComplaint && f.followUpStatus !== "RESOLVED"
                  ? "border-l-4 border-l-red-500"
                  : ""
              }`}
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-bold text-karoo-900">{f.guest.fullName}</span>
                    <span className="inline-flex items-center gap-0.5 text-amber-500">
                      {Array.from({ length: f.rating }).map((_, i) => (
                        <Star key={i} className="h-3.5 w-3.5 fill-current" />
                      ))}
                    </span>
                    <StatusBadge status={f.sentiment} />
                    {f.isComplaint && (
                      <span className="badge bg-red-50 text-red-700 border border-red-200">
                        <AlertTriangle className="h-3 w-3" /> Complaint
                      </span>
                    )}
                  </div>
                  <p className="mt-1 text-sm font-semibold text-karoo-900">{f.title}</p>
                  <p className="mt-1 text-xs text-stone-600">{f.comment}</p>
                  {f.managementNotes && (
                    <p className="mt-2 rounded-lg bg-ivory-100 px-3 py-2 text-xs text-stone-700">
                      <strong>Management Follow-Up:</strong> {f.managementNotes}
                    </p>
                  )}
                </div>
                <span className="text-[11px] text-stone-400">{formatDateTimeZA(f.createdAt)}</span>
              </div>
              {f.isComplaint && (
                <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-stone-100 pt-3">
                  <select
                    value={f.followUpStatus}
                    onChange={(e) => updateFollowUp(f.id, e.target.value, f.managementNotes)}
                    className="rounded-lg border border-stone-300 px-2.5 py-1 text-xs font-semibold"
                  >
                    <option value="PENDING">Pending Management Review</option>
                    <option value="IN_PROGRESS">Follow-Up In Progress</option>
                    <option value="RESOLVED">Resolved</option>
                  </select>
                </div>
              )}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
