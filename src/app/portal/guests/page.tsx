"use client";

import { useEffect, useState } from "react";
import {
  Search,
  UserPlus,
  Upload,
  Download,
  Users,
  ShieldCheck,
  X,
  Archive,
  Trash2,
  FileJson,
  GitMerge,
  AlertTriangle,
} from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { CHANNEL_LABELS, formatDateZA, formatDateTimeZA, formatZar } from "@/lib/format";

export default function PortalGuestsPage() {
  const [guests, setGuests] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");
  const [consentFilter, setConsentFilter] = useState("");
  const [travellerFilter, setTravellerFilter] = useState("");
  const [archived, setArchived] = useState(false);

  const [selectedGuest, setSelectedGuest] = useState<any | null>(null);
  const [showAdd, setShowAdd] = useState(false);
  const [showImport, setShowImport] = useState(false);
  const [showDuplicates, setShowDuplicates] = useState(false);
  const [duplicates, setDuplicates] = useState<any[]>([]);
  const [csvText, setCsvText] = useState(
    "Full Name,Email,Telephone,Country,Traveller Type,Preferred Room,Marketing Consent,Consent Method,Check-In,Check-Out,Accommodation Type,Booking Reference,Booking Channel,Booking Value\n"
  );
  const [banner, setBanner] = useState("");
  const [noteText, setNoteText] = useState("");

  const [addForm, setAddForm] = useState({
    fullName: "",
    email: "",
    phone: "",
    country: "South Africa",
    preferredRoomType: "Luxury Suite",
    travellerType: "HOLIDAY",
    marketingConsentStatus: "UNKNOWN",
    marketingConsentMethod: "Check-In Registration Form",
    notes: "",
    addStay: false,
    bookingReference: "",
    checkInDate: "",
    checkOutDate: "",
    accommodationType: "Luxury Suite",
    bookingChannel: "DIRECT_PHONE",
    totalValueZar: "4500",
  });

  async function loadGuests() {
    setLoading(true);
    const params = new URLSearchParams();
    if (search) params.set("search", search);
    if (consentFilter) params.set("consent", consentFilter);
    if (travellerFilter) params.set("travellerType", travellerFilter);
    if (archived) params.set("archived", "true");

    const res = await fetch(`/api/portal/guests?${params.toString()}`);
    const data = await res.json();
    setGuests(data.guests || []);
    setLoading(false);
  }

  useEffect(() => {
    void loadGuests();
  }, [consentFilter, travellerFilter, archived]);

  async function openGuestProfile(id: string) {
    const res = await fetch(`/api/portal/guests/${id}`);
    if (res.ok) {
      const data = await res.json();
      setSelectedGuest(data.guest);
    }
  }

  async function handleAddGuest(e: React.FormEvent) {
    e.preventDefault();
    setBanner("");
    const payload: any = {
      fullName: addForm.fullName,
      email: addForm.email || undefined,
      phone: addForm.phone || undefined,
      country: addForm.country,
      preferredRoomType: addForm.preferredRoomType,
      travellerType: addForm.travellerType,
      marketingConsentStatus: addForm.marketingConsentStatus,
      marketingConsentMethod: addForm.marketingConsentMethod,
      notes: addForm.notes,
    };
    if (addForm.addStay && addForm.checkInDate && addForm.checkOutDate) {
      payload.initialBooking = {
        bookingReference:
          addForm.bookingReference || `BK-${Date.now().toString().slice(-6)}`,
        checkInDate: addForm.checkInDate,
        checkOutDate: addForm.checkOutDate,
        accommodationType: addForm.accommodationType,
        bookingChannel: addForm.bookingChannel,
        totalValueZar: Number(addForm.totalValueZar || 0),
      };
    }

    const res = await fetch("/api/portal/guests", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner(data.error || "Failed to add guest");
      return;
    }
    setShowAdd(false);
    setBanner(
      data.duplicateWarning
        ? `Added "${addForm.fullName}" — Note: ${data.duplicateWarning.length} potential duplicate record(s) detected! Open Duplicate Scanner to merge.`
        : `Added "${addForm.fullName}" to your Guest CRM with POPIA consent ledger entry.`
    );
    await loadGuests();
  }

  async function scanDuplicates() {
    const res = await fetch("/api/portal/guests/duplicates");
    const data = await res.json();
    setDuplicates(data.duplicatePairs || []);
    setShowDuplicates(true);
  }

  async function mergePair(primaryGuestId: string, duplicateGuestId: string) {
    const res = await fetch("/api/portal/guests/duplicates", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ primaryGuestId, duplicateGuestId }),
    });
    if (res.ok) {
      setBanner("Duplicate guest records merged cleanly with full stay, consent & loyalty history preserved.");
      await scanDuplicates();
      await loadGuests();
    }
  }

  async function handleImportSubmit(e: React.FormEvent) {
    e.preventDefault();
    const res = await fetch("/api/portal/guests/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ csvText }),
    });
    const data = await res.json();
    if (!res.ok) {
      setBanner(data.error || "Import failed");
      return;
    }
    const r = data.result;
    setShowImport(false);
    setBanner(
      `Import complete: ${r.created} created, ${r.updated} updated, ${r.bookingsCreated} historical stays added, ${r.duplicatesDetected} duplicates matched.`
    );
    await loadGuests();
  }

  async function handleFileUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    const res = await fetch("/api/portal/guests/import", { method: "POST", body: fd });
    const data = await res.json();
    if (!res.ok) {
      setBanner(data.error || "File import failed");
      return;
    }
    const r = data.result;
    setShowImport(false);
    setBanner(
      `File imported: ${r.created} new guests, ${r.updated} updated, ${r.bookingsCreated} stays recorded.`
    );
    await loadGuests();
  }

  async function addGuestNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedGuest || !noteText.trim()) return;
    const res = await fetch(`/api/portal/guests/${selectedGuest.id}/notes`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content: noteText }),
    });
    if (res.ok) {
      setNoteText("");
      await openGuestProfile(selectedGuest.id);
    }
  }

  async function updateGuestConsent(guestId: string, status: string) {
    await fetch(`/api/portal/guests/${guestId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        marketingConsentStatus: status,
        marketingConsentMethod: "Staff Profile Update (POPIA Verified)",
      }),
    });
    await openGuestProfile(guestId);
    await loadGuests();
  }

  async function toggleArchive(guestId: string, isArchived: boolean) {
    await fetch(`/api/portal/guests/${guestId}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ isArchived }),
    });
    await loadGuests();
    if (selectedGuest?.id === guestId) {
      await openGuestProfile(guestId);
    }
  }

  async function handlePopiaDelete(guestId: string, mode: "ANONYMISE" | "HARD_DELETE") {
    const label =
      mode === "HARD_DELETE"
        ? "permanently delete this guest and all associated history"
        : "anonymise this guest's personal details (POPIA erasure)";
    if (!confirm(`Are you sure you want to ${label}?`)) return;
    const res = await fetch(
      `/api/portal/guests/${guestId}?mode=${mode === "HARD_DELETE" ? "hard" : "anonymise"}`,
      { method: "DELETE" }
    );
    if (res.ok) {
      setSelectedGuest(null);
      setBanner("POPIA data erasure completed and logged in the audit trail.");
      await loadGuests();
    }
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h1 className="font-serif text-3xl font-bold text-karoo-900">
            Hospitality Guest CRM
          </h1>
          <p className="mt-1 text-sm text-stone-600">
            Manage guest profiles, stay histories, preferences, POPIA marketing consent, duplicate merging, and CSV/Excel imports.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={scanDuplicates} className="btn-secondary py-2 text-xs">
            <GitMerge className="h-4 w-4" /> Duplicate Scanner
          </button>
          <button type="button" onClick={() => setShowImport(true)} className="btn-secondary py-2 text-xs">
            <Upload className="h-4 w-4" /> Import CSV/Excel
          </button>
          <a href="/api/portal/guests/import?format=csv" className="btn-secondary py-2 text-xs">
            <Download className="h-4 w-4" /> Export CSV
          </a>
          <a href="/api/portal/guests/import?format=xlsx" className="btn-secondary py-2 text-xs">
            <Download className="h-4 w-4" /> Excel
          </a>
          <button type="button" onClick={() => setShowAdd(true)} className="btn-primary py-2 text-xs">
            <UserPlus className="h-4 w-4" /> Add Guest
          </button>
        </div>
      </div>

      {banner && (
        <div className="rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          {banner}
        </div>
      )}

      {/* Search & Filters */}
      <div className="card-surface flex flex-wrap items-center gap-3 p-4">
        <div className="relative min-w-[240px] flex-1">
          <Search className="pointer-events-none absolute left-3 top-2.5 h-4 w-4 text-stone-400" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && loadGuests()}
            placeholder="Search by guest name, email, telephone, country, or room..."
            className="input-field pl-9"
          />
        </div>
        <button type="button" onClick={loadGuests} className="btn-secondary py-2 text-xs">
          Search
        </button>
        <select
          value={consentFilter}
          onChange={(e) => setConsentFilter(e.target.value)}
          className="input-field w-44 py-2 text-xs"
        >
          <option value="">All POPIA Consent</option>
          <option value="OPTED_IN">Opted In</option>
          <option value="UNKNOWN">Unverified (Unknown)</option>
          <option value="OPTED_OUT">Opted Out</option>
        </select>
        <select
          value={travellerFilter}
          onChange={(e) => setTravellerFilter(e.target.value)}
          className="input-field w-44 py-2 text-xs"
        >
          <option value="">All Traveller Types</option>
          <option value="HOLIDAY">Holiday</option>
          <option value="BUSINESS">Business</option>
          <option value="CORPORATE">Corporate</option>
          <option value="FAMILY">Family</option>
          <option value="COUPLE">Couple</option>
          <option value="SOLO">Solo</option>
        </select>
        <button
          type="button"
          onClick={() => setArchived(!archived)}
          className={`py-2 text-xs ${archived ? "btn-primary" : "btn-secondary"}`}
        >
          <Archive className="h-3.5 w-3.5" /> {archived ? "Viewing Archived" : "Show Archived"}
        </button>
      </div>

      {/* Guest Table */}
      <div className="card-surface overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
              <tr>
                <th className="px-6 py-3">Guest</th>
                <th className="px-4 py-3">Contact &amp; Country</th>
                <th className="px-4 py-3">Stays / Nights</th>
                <th className="px-4 py-3">Last Checkout</th>
                <th className="px-4 py-3">Lifetime Spend</th>
                <th className="px-4 py-3">POPIA Consent</th>
                <th className="px-4 py-3">Profile</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-stone-100">
              {loading ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-stone-500">
                    Loading guest database...
                  </td>
                </tr>
              ) : guests.length === 0 ? (
                <tr>
                  <td colSpan={7} className="px-6 py-10 text-center text-stone-500">
                    No guests match your current filters.
                  </td>
                </tr>
              ) : (
                guests.map((g) => (
                  <tr key={g.id} className="hover:bg-ivory-50/70">
                    <td className="px-6 py-3.5">
                      <div className="flex items-center gap-2">
                        <span className="font-semibold text-karoo-900">{g.fullName}</span>
                        {g.isVip && <StatusBadge status="VIP" label="VIP" />}
                      </div>
                      <p className="text-xs text-stone-500">
                        {g.travellerType} • {g.preferredRoomType || "Any room"} • {g.loyaltyPoints} pts
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs">
                      <p className="text-stone-800">{g.email || "—"}</p>
                      <p className="text-stone-500">
                        {g.phone || "—"} {g.country ? `• ${g.country}` : ""}
                      </p>
                    </td>
                    <td className="px-4 py-3.5 text-xs font-semibold text-karoo-900">
                      {g.totalStays} stays ({g.totalNights} nights)
                    </td>
                    <td className="px-4 py-3.5 text-xs text-stone-600">
                      {formatDateZA(g.lastCheckoutDate)}
                    </td>
                    <td className="px-4 py-3.5 font-semibold text-karoo-900">
                      {formatZar(g.totalSpendZar)}
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={g.marketingConsentStatus} />
                    </td>
                    <td className="px-4 py-3.5">
                      <button
                        type="button"
                        onClick={() => openGuestProfile(g.id)}
                        className="rounded-lg border border-winelands-200 bg-winelands-50 px-3 py-1.5 text-xs font-semibold text-winelands-800 hover:bg-winelands-100"
                      >
                        360° View
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add Guest Modal */}
      {showAdd && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h2 className="font-serif text-2xl font-bold text-karoo-900">
                Add Guest to CRM
              </h2>
              <button type="button" onClick={() => setShowAdd(false)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <form onSubmit={handleAddGuest} className="mt-5 space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold">Full Name *</label>
                  <input
                    required
                    value={addForm.fullName}
                    onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Email Address</label>
                  <input
                    type="email"
                    value={addForm.email}
                    onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Telephone / WhatsApp</label>
                  <input
                    value={addForm.phone}
                    onChange={(e) => setAddForm({ ...addForm, phone: e.target.value })}
                    placeholder="+27 82 000 0000"
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Country</label>
                  <input
                    value={addForm.country}
                    onChange={(e) => setAddForm({ ...addForm, country: e.target.value })}
                    className="input-field"
                  />
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Traveller Category</label>
                  <select
                    value={addForm.travellerType}
                    onChange={(e) => setAddForm({ ...addForm, travellerType: e.target.value })}
                    className="input-field"
                  >
                    <option value="HOLIDAY">Holiday</option>
                    <option value="BUSINESS">Business</option>
                    <option value="CORPORATE">Corporate</option>
                    <option value="FAMILY">Family</option>
                    <option value="COUPLE">Couple</option>
                    <option value="SOLO">Solo</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1 block text-xs font-semibold">Preferred Room Type</label>
                  <input
                    value={addForm.preferredRoomType}
                    onChange={(e) => setAddForm({ ...addForm, preferredRoomType: e.target.value })}
                    className="input-field"
                  />
                </div>
              </div>

              <div className="rounded-2xl border border-winelands-200 bg-winelands-50/50 p-4">
                <p className="text-xs font-bold uppercase text-winelands-800">
                  POPIA Marketing Consent (Do Not Assume Consent from Past Stays)
                </p>
                <div className="mt-3 grid gap-3 sm:grid-cols-2">
                  <select
                    value={addForm.marketingConsentStatus}
                    onChange={(e) =>
                      setAddForm({ ...addForm, marketingConsentStatus: e.target.value })
                    }
                    className="input-field text-xs"
                  >
                    <option value="UNKNOWN">Unknown / Unverified (No Marketing)</option>
                    <option value="OPTED_IN">Verified Opt-In (Consented)</option>
                    <option value="OPTED_OUT">Opted Out (Do Not Contact for Marketing)</option>
                  </select>
                  <input
                    value={addForm.marketingConsentMethod}
                    onChange={(e) =>
                      setAddForm({ ...addForm, marketingConsentMethod: e.target.value })
                    }
                    placeholder="How/when consent was obtained"
                    className="input-field text-xs"
                  />
                </div>
              </div>

              <label className="flex items-center gap-2 text-xs font-semibold text-stone-700">
                <input
                  type="checkbox"
                  checked={addForm.addStay}
                  onChange={(e) => setAddForm({ ...addForm, addStay: e.target.checked })}
                />
                Record initial stay / booking details
              </label>

              {addForm.addStay && (
                <div className="grid gap-3 rounded-2xl border border-stone-200 bg-ivory-50 p-4 sm:grid-cols-2">
                  <input
                    type="date"
                    value={addForm.checkInDate}
                    onChange={(e) => setAddForm({ ...addForm, checkInDate: e.target.value })}
                    className="input-field text-xs"
                  />
                  <input
                    type="date"
                    value={addForm.checkOutDate}
                    onChange={(e) => setAddForm({ ...addForm, checkOutDate: e.target.value })}
                    className="input-field text-xs"
                  />
                  <input
                    value={addForm.bookingReference}
                    onChange={(e) => setAddForm({ ...addForm, bookingReference: e.target.value })}
                    placeholder="Booking Ref (e.g., BK-2026-901)"
                    className="input-field text-xs"
                  />
                  <input
                    type="number"
                    value={addForm.totalValueZar}
                    onChange={(e) => setAddForm({ ...addForm, totalValueZar: e.target.value })}
                    placeholder="Booking Value (ZAR)"
                    className="input-field text-xs"
                  />
                  <select
                    value={addForm.bookingChannel}
                    onChange={(e) => setAddForm({ ...addForm, bookingChannel: e.target.value })}
                    className="input-field text-xs"
                  >
                    {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>{v}</option>
                    ))}
                  </select>
                  <input
                    value={addForm.accommodationType}
                    onChange={(e) => setAddForm({ ...addForm, accommodationType: e.target.value })}
                    placeholder="Room / Accommodation Type"
                    className="input-field text-xs"
                  />
                </div>
              )}

              <div>
                <label className="mb-1 block text-xs font-semibold">Guest Preferences &amp; Notes</label>
                <textarea
                  rows={2}
                  value={addForm.notes}
                  onChange={(e) => setAddForm({ ...addForm, notes: e.target.value })}
                  className="input-field text-xs"
                />
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button type="button" onClick={() => setShowAdd(false)} className="btn-secondary">
                  Cancel
                </button>
                <button type="submit" className="btn-primary">
                  Save Guest Record
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import CSV/Excel Modal */}
      {showImport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-2xl rounded-3xl bg-white p-7 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <h2 className="font-serif text-2xl font-bold text-karoo-900">
                Import Guests via CSV or Excel (.xlsx)
              </h2>
              <button type="button" onClick={() => setShowImport(false)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-dashed border-winelands-300 bg-winelands-50/50 p-4">
                <label className="block text-xs font-semibold text-winelands-900">
                  Upload .csv or .xlsx file directly
                </label>
                <input
                  type="file"
                  accept=".csv,.xlsx,.xls"
                  onChange={handleFileUpload}
                  className="mt-2 text-xs"
                />
              </div>
              <form onSubmit={handleImportSubmit} className="space-y-3">
                <label className="block text-xs font-semibold text-stone-700">
                  Or paste CSV rows (Historical imports default POPIA consent to UNKNOWN unless specified)
                </label>
                <textarea
                  rows={6}
                  value={csvText}
                  onChange={(e) => setCsvText(e.target.value)}
                  className="input-field font-mono text-xs"
                />
                <div className="flex justify-end gap-3">
                  <button type="button" onClick={() => setShowImport(false)} className="btn-secondary">
                    Cancel
                  </button>
                  <button type="submit" className="btn-primary">
                    Run Duplicate-Aware Import
                  </button>
                </div>
              </form>
            </div>
          </div>
        </div>
      )}

      {/* Duplicate Detection & Merge Modal */}
      {showDuplicates && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="max-h-[85vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-white p-7 shadow-2xl">
            <div className="flex items-center justify-between border-b border-stone-200 pb-4">
              <div>
                <h2 className="font-serif text-2xl font-bold text-karoo-900">
                  Duplicate Guest Scanner
                </h2>
                <p className="text-xs text-stone-500">
                  Matches identical email addresses and normalised South African phone numbers.
                </p>
              </div>
              <button type="button" onClick={() => setShowDuplicates(false)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>
            <div className="mt-4 space-y-3">
              {duplicates.length === 0 ? (
                <div className="rounded-xl bg-emerald-50 p-4 text-sm text-emerald-800">
                  Zero duplicate guest records detected! Your guest database is clean.
                </div>
              ) : (
                duplicates.map((pair, idx) => (
                  <div
                    key={idx}
                    className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-200 bg-amber-50/60 p-4"
                  >
                    <div className="text-xs">
                      <span className="badge bg-amber-100 text-amber-900">
                        Matched by {pair.matchType}: {pair.matchKey}
                      </span>
                      <p className="mt-2 font-semibold text-karoo-900">
                        Keep Primary: {pair.primary.fullName} ({pair.primary.email || pair.primary.phone}) — {pair.primary.totalStays} stays
                      </p>
                      <p className="text-stone-600">
                        Merge Duplicate: {pair.duplicate.fullName} ({pair.duplicate.email || pair.duplicate.phone}) — {pair.duplicate.totalStays} stays
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => mergePair(pair.primary.id, pair.duplicate.id)}
                      className="btn-primary py-1.5 text-xs"
                    >
                      <GitMerge className="h-3.5 w-3.5" /> Merge Into Primary
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* Guest 360° Profile Drawer */}
      {selectedGuest && (
        <div className="fixed inset-0 z-50 flex justify-end bg-black/40">
          <div className="h-full w-full max-w-2xl overflow-y-auto bg-white p-7 shadow-2xl">
            <div className="flex items-start justify-between border-b border-stone-200 pb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-serif text-2xl font-bold text-karoo-900">
                    {selectedGuest.fullName}
                  </h2>
                  {selectedGuest.isVip && <StatusBadge status="VIP" />}
                </div>
                <p className="mt-1 text-xs text-stone-500">
                  {selectedGuest.email || "No email"} • {selectedGuest.phone || "No phone"} •{" "}
                  {selectedGuest.country || "—"}
                </p>
              </div>
              <button type="button" onClick={() => setSelectedGuest(null)}>
                <X className="h-5 w-5 text-stone-500" />
              </button>
            </div>

            {/* Key Stats */}
            <div className="mt-4 grid grid-cols-4 gap-2.5 text-center">
              <div className="rounded-xl bg-ivory-50 p-3">
                <p className="text-[11px] text-stone-500">Stays</p>
                <p className="text-lg font-bold text-karoo-900">{selectedGuest.totalStays}</p>
              </div>
              <div className="rounded-xl bg-ivory-50 p-3">
                <p className="text-[11px] text-stone-500">Nights</p>
                <p className="text-lg font-bold text-karoo-900">{selectedGuest.totalNights}</p>
              </div>
              <div className="rounded-xl bg-ivory-50 p-3">
                <p className="text-[11px] text-stone-500">Spend</p>
                <p className="text-sm font-bold text-winelands-700">
                  {formatZar(selectedGuest.totalSpendZar)}
                </p>
              </div>
              <div className="rounded-xl bg-ivory-50 p-3">
                <p className="text-[11px] text-stone-500">Loyalty</p>
                <p className="text-lg font-bold text-terracotta-600">
                  {selectedGuest.loyaltyPoints} pts
                </p>
              </div>
            </div>

            {/* POPIA Consent Controls & DSAR Actions */}
            <div className="mt-5 rounded-2xl border border-winelands-200 bg-winelands-50/50 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-bold text-winelands-900">
                  <ShieldCheck className="h-4 w-4" /> POPIA Consent &amp; Data Subject Rights
                </div>
                <div className="flex gap-2">
                  <a
                    href={`/api/portal/guests/${selectedGuest.id}/dsar`}
                    className="inline-flex items-center gap-1 rounded-lg border border-winelands-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-winelands-800"
                  >
                    <FileJson className="h-3 w-3" /> DSAR Export
                  </a>
                  <button
                    type="button"
                    onClick={() => toggleArchive(selectedGuest.id, !selectedGuest.isArchived)}
                    className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-[11px] font-semibold text-stone-700"
                  >
                    {selectedGuest.isArchived ? "Restore" : "Archive"}
                  </button>
                  <button
                    type="button"
                    onClick={() => handlePopiaDelete(selectedGuest.id, "ANONYMISE")}
                    className="inline-flex items-center gap-1 rounded-lg border border-red-200 bg-red-50 px-2.5 py-1 text-[11px] font-semibold text-red-700"
                  >
                    <Trash2 className="h-3 w-3" /> POPIA Erase
                  </button>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                <span>Current Status:</span>
                <StatusBadge status={selectedGuest.marketingConsentStatus} />
                <select
                  value={selectedGuest.marketingConsentStatus}
                  onChange={(e) => updateGuestConsent(selectedGuest.id, e.target.value)}
                  className="rounded-lg border border-stone-300 bg-white px-2.5 py-1 text-xs"
                >
                  <option value="UNKNOWN">UNKNOWN (Unverified)</option>
                  <option value="OPTED_IN">OPTED_IN (Consented)</option>
                  <option value="OPTED_OUT">OPTED_OUT (Opted Out)</option>
                </select>
              </div>
              {selectedGuest.consentRecords?.length > 0 && (
                <div className="mt-3 space-y-1 border-t border-winelands-200/60 pt-2.5 text-[11px] text-stone-600">
                  {selectedGuest.consentRecords.slice(0, 4).map((c: any) => (
                    <p key={c.id}>
                      • {formatDateTimeZA(c.recordedAt)} — <strong>{c.status}</strong> via {c.source}
                    </p>
                  ))}
                </div>
              )}
            </div>

            {/* Stay History */}
            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Stay &amp; Booking History ({selectedGuest.bookings.length})
              </h3>
              <div className="mt-2 space-y-2">
                {selectedGuest.bookings.map((b: any) => (
                  <div
                    key={b.id}
                    className="flex items-center justify-between rounded-xl border border-stone-200 px-4 py-3 text-xs"
                  >
                    <div>
                      <p className="font-semibold text-karoo-900">
                        {b.bookingReference} — {b.accommodationType} ({b.nights} nights)
                      </p>
                      <p className="text-stone-500">
                        {formatDateZA(b.checkInDate)} → {formatDateZA(b.checkOutDate)} •{" "}
                        {CHANNEL_LABELS[b.bookingChannel] || b.bookingChannel}
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="font-bold text-karoo-900">{formatZar(b.totalValueZar)}</p>
                      <StatusBadge status={b.attributionType} label={b.attributionType.replace(/_/g, " ")} />
                    </div>
                  </div>
                ))}
              </div>
            </div>

            {/* Relationship Notes */}
            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Relationship Notes &amp; Preferences
              </h3>
              <form onSubmit={addGuestNote} className="mt-2 flex gap-2">
                <input
                  value={noteText}
                  onChange={(e) => setNoteText(e.target.value)}
                  placeholder="Add a guest preference, dietary note, or follow-up comment..."
                  className="input-field py-1.5 text-xs"
                />
                <button type="submit" className="btn-primary py-1.5 text-xs">
                  Add Note
                </button>
              </form>
              <div className="mt-3 space-y-2">
                {selectedGuest.guestNotes.map((n: any) => (
                  <div key={n.id} className="rounded-xl bg-ivory-50 p-3 text-xs">
                    <p className="text-stone-800">{n.content}</p>
                    <p className="mt-1 text-[10px] text-stone-400">
                      {n.authorName} • {formatDateTimeZA(n.createdAt)}
                    </p>
                  </div>
                ))}
              </div>
            </div>

            {/* Recent Comms */}
            <div className="mt-6">
              <h3 className="text-xs font-bold uppercase tracking-wider text-stone-500">
                Recent Communication History ({selectedGuest.communicationLogs.length})
              </h3>
              <div className="mt-2 space-y-2">
                {selectedGuest.communicationLogs.slice(0, 6).map((c: any) => (
                  <div key={c.id} className="rounded-xl border border-stone-100 bg-ivory-50 p-3 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-karoo-900">
                        {c.channel} ({c.direction}) • {c.deliveryMode}
                      </span>
                      <StatusBadge status={c.status} />
                    </div>
                    <p className="mt-1 text-stone-600">{c.body}</p>
                    <p className="mt-1 text-[10px] text-stone-400">
                      {formatDateTimeZA(c.sentAt)}
                    </p>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
