"use client";

import { useEffect, useState } from "react";
import {
  Plus,
  CheckCircle2,
  CalendarCheck2,
  Plug,
  X,
} from "lucide-react";
import { KpiCard, StatusBadge } from "@/components/ui";
import { ENQUIRY_STATUS_LABELS, formatDateZA, formatZar } from "@/lib/format";

const STATUSES = [
  "NEW_ENQUIRY",
  "CONTACTED",
  "QUOTATION_SENT",
  "AWAITING_CONFIRMATION",
  "BOOKING_CONFIRMED",
  "BOOKING_LOST",
  "CANCELLED",
];

export default function PortalEnquiriesPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [statusFilter, setStatusFilter] = useState("");
  const [showNew, setShowNew] = useState(false);
  const [confirmTarget, setConfirmTarget] = useState<any | null>(null);
  const [banner, setBanner] = useState("");

  const [newForm, setNewForm] = useState({
    guestId: "",
    requestedCheckIn: new Date(Date.now() + 14 * 86400000).toISOString().slice(0, 10),
    requestedCheckOut: new Date(Date.now() + 17 * 86400000).toISOString().slice(0, 10),
    numberOfGuests: "2",
    roomPreference: "Luxury Suite",
    quotedPriceZar: "6400",
    source: "Direct Returning Guest Phone Enquiry",
    specialRequests: "",
  });

  const [confirmForm, setConfirmForm] = useState({
    bookingReference: "",
    totalValueZar: "6400",
    accommodationType: "Luxury Suite",
    bookingChannel: "DIRECT_GUESTLOOP",
  });

  async function load() {
    setLoading(true);
    const res = await fetch("/api/portal/enquiries");
    const json = await res.json();
    setData(json);
    if (!newForm.guestId && json.guests?.[0]) {
      setNewForm((f) => ({
        ...f,
        guestId: json.guests[0].id,
        roomPreference: json.guests[0].preferredRoomType || "Luxury Suite",
      }));
    }
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createEnquiry(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/portal/enquiries", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        action: "CREATE_ENQUIRY",
        ...newForm,
        numberOfGuests: Number(newForm.numberOfGuests),
        quotedPriceZar: newForm.quotedPriceZar ? Number(newForm.quotedPriceZar) : null,
      }),
    });
    if (res.ok) {
      setShowNew(false);
      setBanner("New direct booking enquiry logged (tracked separately from confirmed bookings).");
      await load();
    }
  }

  async function updateStatus(enquiryId: string, status: string, assignedToId?: string) {
    await fetch("/api/portal/enquiries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ enquiryId, status, assignedToId }),
    });
    await load();
  }

  async function handleConfirmBooking(e: React.FormEvent) {
    e.preventDefault();
    if (!confirmTarget) return;
    const res = await fetch("/api/portal/enquiries", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        enquiryId: confirmTarget.id,
        confirmDirectBooking: {
          bookingReference: confirmForm.bookingReference || undefined,
          totalValueZar: Number(confirmForm.totalValueZar),
          accommodationType: confirmForm.accommodationType,
          bookingChannel: confirmForm.bookingChannel,
        },
      }),
    });
    const json = await res.json();
    if (res.ok) {
      setConfirmTarget(null);
      setBanner(
        `Direct booking CONFIRMED! Booking ref ${json.booking.bookingReference} created, loyalty points awarded, and Post-Stay Follow-Up workflow scheduled.`
      );
      await load();
    }
  }

  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading booking enquiries...</div>;
  }

  const filtered = statusFilter
    ? data.enquiries.filter((e: any) => e.status === statusFilter)
    : data.enquiries;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            Direct Booking Enquiry Management
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Track returning guest enquiries separately from confirmed direct bookings. Confirming an enquiry creates a verified stay record and awards loyalty points.
          </p>
        </div>
        <button type="button" onClick={() => setShowNew(true)} className="btn-primary">
          <Plus className="h-4 w-4" /> Log Direct Enquiry
        </button>
      </div>

      {banner && (
        <div className="rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          {banner}
        </div>
      )}

      {/* Pipeline Summary */}
      <div className="grid gap-3 sm:grid-cols-4">
        <KpiCard
          title="Total Enquiries"
          value={String(data.enquiries.length)}
          subtitle="Never counted as revenue until confirmed"
        />
        <KpiCard
          title="Open Pipeline"
          value={String(
            data.statusCounts.NEW_ENQUIRY +
              data.statusCounts.CONTACTED +
              data.statusCounts.QUOTATION_SENT +
              data.statusCounts.AWAITING_CONFIRMATION
          )}
          accent="terracotta"
        />
        <KpiCard
          title="Booking Confirmed"
          value={String(data.statusCounts.BOOKING_CONFIRMED)}
          accent="green"
        />
        <KpiCard
          title="Lost / Cancelled"
          value={`${data.statusCounts.BOOKING_LOST} / ${data.statusCounts.CANCELLED}`}
        />
      </div>

      {/* Status Filter Pills */}
      <div className="flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setStatusFilter("")}
          className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
            !statusFilter ? "bg-winelands-700 text-white" : "bg-white border border-stone-200 text-stone-600"
          }`}
        >
          All ({data.enquiries.length})
        </button>
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            onClick={() => setStatusFilter(s)}
            className={`rounded-xl px-3 py-1.5 text-xs font-semibold ${
              statusFilter === s
                ? "bg-winelands-700 text-white"
                : "bg-white border border-stone-200 text-stone-600"
            }`}
          >
            {ENQUIRY_STATUS_LABELS[s]} ({data.statusCounts[s] || 0})
          </button>
        ))}
      </div>

      {/* Enquiries Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-5 py-3">Ref &amp; Guest</th>
                <th className="px-4 py-3">Requested Dates</th>
                <th className="px-4 py-3">Room &amp; Guests</th>
                <th className="px-4 py-3">Quote (ZAR)</th>
                <th className="px-4 py-3">Assigned Staff</th>
                <th className="px-4 py-3">Status</th>
                <th className="px-4 py-3">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {filtered.map((e: any) => (
                <tr key={e.id} className="hover:bg-ivory-50/70">
                  <td className="px-5 py-3.5">
                    <p className="font-semibold text-karoo-900">{e.guest.fullName}</p>
                    <p className="font-mono text-[11px] text-stone-500">
                      {e.enquiryReference} • {e.source}
                    </p>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <p className="font-medium text-karoo-900">
                      {formatDateZA(e.requestedCheckIn)} → {formatDateZA(e.requestedCheckOut)}
                    </p>
                    <p className="text-stone-500">{e.nights} night(s)</p>
                  </td>
                  <td className="px-4 py-3.5 text-xs">
                    <p className="font-medium">{e.roomPreference || "Standard Room"}</p>
                    <p className="text-stone-500">{e.numberOfGuests} guest(s)</p>
                  </td>
                  <td className="px-4 py-3.5 font-semibold text-karoo-900">
                    {e.quotedPriceZar ? formatZar(e.quotedPriceZar) : "Not quoted"}
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={e.assignedToId || ""}
                      onChange={(ev) => updateStatus(e.id, e.status, ev.target.value)}
                      className="rounded-lg border border-stone-200 px-2 py-1 text-xs"
                    >
                      <option value="">Unassigned</option>
                      {data.staff.map((st: any) => (
                        <option key={st.id} value={st.id}>{st.fullName}</option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3.5">
                    <select
                      value={e.status}
                      onChange={(ev) => updateStatus(e.id, ev.target.value)}
                      className="rounded-lg border border-stone-200 px-2 py-1 text-xs font-medium"
                    >
                      {STATUSES.map((st) => (
                        <option key={st} value={st}>
                          {ENQUIRY_STATUS_LABELS[st]}
                        </option>
                      ))}
                    </select>
                  </td>
                  <td className="px-4 py-3.5">
                    {e.confirmedBooking ? (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
                        <CheckCircle2 className="h-4 w-4" /> {e.confirmedBooking.bookingReference}
                      </span>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setConfirmTarget(e);
                          setConfirmForm({
                            bookingReference: "",
                            totalValueZar: String(e.quotedPriceZar || 6000),
                            accommodationType: e.roomPreference || "Luxury Suite",
                            bookingChannel: "DIRECT_GUESTLOOP",
                          });
                        }}
                        className="btn-primary py-1.5 text-xs"
                      >
                        <CalendarCheck2 className="h-3.5 w-3.5" /> Confirm Direct Stay
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>

      {/* Optional Integration Adapters */}
      <div className="card-surface p-6">
        <div className="flex items-center gap-2">
          <Plug className="h-5 w-5 text-winelands-700" />
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Booking Import &amp; Optional PMS / OTA Integration Adapters
          </h2>
        </div>
        <p className="mt-1 text-xs text-stone-500">
          GuestLoop operates immediately with CSV imports and manual booking updates — with clean adapter interfaces ready for authorised future connections.
        </p>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {data.adapters.map((a: any) => (
            <div key={a.id} className="rounded-xl border border-stone-200 bg-ivory-50 p-3.5 text-xs">
              <p className="font-semibold text-karoo-900">{a.displayName}</p>
              <div className="mt-2 flex items-center justify-between">
                <StatusBadge status={a.isEnabled ? "ACTIVE" : "ADAPTER_READY"} />
                <span className="text-[11px] text-stone-400">{a.provider}</span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Log New Enquiry Modal */}
      {showNew && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={createEnquiry}
            className="w-full max-w-lg space-y-4 rounded-3xl bg-white p-7 shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-stone-200 pb-3">
              <h2 className="font-serif text-2xl font-bold text-karoo-900">
                Record Direct Booking Enquiry
              </h2>
              <button type="button" onClick={() => setShowNew(false)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Guest *</label>
              <select
                required
                value={newForm.guestId}
                onChange={(e) => setNewForm({ ...newForm, guestId: e.target.value })}
                className="input-field text-xs"
              >
                {data.guests.map((g: any) => (
                  <option key={g.id} value={g.id}>{g.fullName} ({g.email || g.phone})</option>
                ))}
              </select>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Check-In *</label>
                <input
                  required
                  type="date"
                  value={newForm.requestedCheckIn}
                  onChange={(e) => setNewForm({ ...newForm, requestedCheckIn: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Check-Out *</label>
                <input
                  required
                  type="date"
                  value={newForm.requestedCheckOut}
                  onChange={(e) => setNewForm({ ...newForm, requestedCheckOut: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Guests</label>
                <input
                  type="number"
                  min={1}
                  value={newForm.numberOfGuests}
                  onChange={(e) => setNewForm({ ...newForm, numberOfGuests: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Quoted Price (ZAR)</label>
                <input
                  type="number"
                  value={newForm.quotedPriceZar}
                  onChange={(e) => setNewForm({ ...newForm, quotedPriceZar: e.target.value })}
                  className="input-field text-xs"
                />
              </div>
            </div>
            <input
              value={newForm.roomPreference}
              onChange={(e) => setNewForm({ ...newForm, roomPreference: e.target.value })}
              placeholder="Room preference"
              className="input-field text-xs"
            />
            <input
              value={newForm.source}
              onChange={(e) => setNewForm({ ...newForm, source: e.target.value })}
              placeholder="Enquiry source"
              className="input-field text-xs"
            />
            <div className="flex justify-end gap-3 pt-2">
              <button type="button" onClick={() => setShowNew(false)} className="btn-secondary">
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Save Enquiry
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Confirm Enquiry -> Real Direct Booking Modal */}
      {confirmTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <form
            onSubmit={handleConfirmBooking}
            className="w-full max-w-lg space-y-4 rounded-3xl bg-white p-7 shadow-2xl"
          >
            <h2 className="font-serif text-2xl font-bold text-karoo-900">
              Confirm Direct Booking ({confirmTarget.enquiryReference})
            </h2>
            <p className="text-xs text-stone-600">
              Converting <strong>{confirmTarget.guest.fullName}&apos;s</strong> enquiry (
              {confirmTarget.nights} nights) into a confirmed direct booking. This automatically
              creates a Booking record, awards loyalty points, and schedules Post-Stay Follow-Up.
            </p>
            <div>
              <label className="mb-1 block text-xs font-semibold">
                Confirmed Booking Reference (leave blank to auto-generate)
              </label>
              <input
                value={confirmForm.bookingReference}
                onChange={(e) =>
                  setConfirmForm({ ...confirmForm, bookingReference: e.target.value })
                }
                placeholder="e.g., DIR-2026-902"
                className="input-field text-xs"
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="mb-1 block text-xs font-semibold">Confirmed Value (ZAR) *</label>
                <input
                  required
                  type="number"
                  min={1}
                  value={confirmForm.totalValueZar}
                  onChange={(e) =>
                    setConfirmForm({ ...confirmForm, totalValueZar: e.target.value })
                  }
                  className="input-field text-xs"
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-semibold">Direct Channel</label>
                <select
                  value={confirmForm.bookingChannel}
                  onChange={(e) =>
                    setConfirmForm({ ...confirmForm, bookingChannel: e.target.value })
                  }
                  className="input-field text-xs"
                >
                  <option value="DIRECT_GUESTLOOP">Direct (GuestLoop Campaign)</option>
                  <option value="DIRECT_WEBSITE">Direct Website</option>
                  <option value="DIRECT_PHONE">Direct Phone / Email</option>
                  <option value="DIRECT_WALKIN">Walk-In</option>
                  <option value="CORPORATE_ACCOUNT">Corporate Account</option>
                </select>
              </div>
            </div>
            <div>
              <label className="mb-1 block text-xs font-semibold">Accommodation Type *</label>
              <input
                required
                value={confirmForm.accommodationType}
                onChange={(e) =>
                  setConfirmForm({ ...confirmForm, accommodationType: e.target.value })
                }
                className="input-field text-xs"
              />
            </div>
            <div className="flex justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setConfirmTarget(null)}
                className="btn-secondary"
              >
                Cancel
              </button>
              <button type="submit" className="btn-primary">
                Confirm &amp; Create Direct Booking
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
