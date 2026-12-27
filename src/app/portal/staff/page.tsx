"use client";

import { useEffect, useState } from "react";
import { UserPlus, Shield } from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatDateTimeZA } from "@/lib/format";
import { getRoleLabel } from "@/lib/rbac";

export default function PortalStaffPage() {
  const [data, setData] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "RECEPTIONIST",
    phone: "",
  });
  const [banner, setBanner] = useState("");

  async function load() {
    setLoading(true);
    const res = await fetch("/api/portal/staff");
    if (res.ok) setData(await res.json());
    setLoading(false);
  }

  useEffect(() => {
    void load();
  }, []);

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    setBanner("");
    const res = await fetch("/api/portal/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "CREATE_STAFF", ...form }),
    });
    const json = await res.json();
    if (!res.ok) {
      setBanner(json.error || "Failed to create staff account");
      return;
    }
    setBanner(`Created staff account ${json.user.email} (${json.user.role}).`);
    setForm({ fullName: "", email: "", password: "", role: "RECEPTIONIST", phone: "" });
    await load();
  }

  async function toggleActive(userId: string, isActive: boolean) {
    const res = await fetch("/api/portal/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action: "TOGGLE_ACTIVE", userId, isActive: !isActive }),
    });
    const json = await res.json();
    if (!res.ok) setBanner(json.error || "Update failed");
    else await load();
  }

  if (loading || !data) {
    return <div className="py-12 text-center text-sm text-stone-500">Loading staff &amp; RBAC...</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-karoo-900">
          Staff Management &amp; Role-Based Access Control
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Create guesthouse staff accounts with least-privilege permissions and inspect staff activity logs.
        </p>
      </div>

      {banner && (
        <div className="rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          {banner}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={createStaff} className="card-surface space-y-3.5 p-6 lg:col-span-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Add Staff Account
          </h2>
          <input
            required
            value={form.fullName}
            onChange={(e) => setForm({ ...form, fullName: e.target.value })}
            placeholder="Full name *"
            className="input-field text-xs"
          />
          <input
            required
            type="email"
            value={form.email}
            onChange={(e) => setForm({ ...form, email: e.target.value })}
            placeholder="Email address *"
            className="input-field text-xs"
          />
          <input
            required
            type="password"
            minLength={8}
            value={form.password}
            onChange={(e) => setForm({ ...form, password: e.target.value })}
            placeholder="Password (min 8 characters) *"
            className="input-field text-xs"
          />
          <select
            value={form.role}
            onChange={(e) => setForm({ ...form, role: e.target.value })}
            className="input-field text-xs"
          >
            <option value="OWNER">Owner</option>
            <option value="GENERAL_MANAGER">General Manager</option>
            <option value="CRM_MANAGER">Customer Relationship Manager</option>
            <option value="MARKETING_ADMIN">Marketing Administrator</option>
            <option value="RECEPTIONIST">Receptionist</option>
          </select>
          <button type="submit" className="btn-primary w-full py-2 text-xs">
            <UserPlus className="h-4 w-4" /> Create Staff Login
          </button>
        </form>

        <div className="card-surface overflow-hidden lg:col-span-8">
          <div className="border-b border-stone-200 px-6 py-4">
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Establishment Staff ({data.staff.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-5 py-3">Name</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Tasks / Enquiries</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {data.staff.map((s: any) => (
                  <tr key={s.id}>
                    <td className="px-5 py-3">
                      <p className="font-semibold text-karoo-900">{s.fullName}</p>
                      <p className="text-xs text-stone-500">{s.email}</p>
                    </td>
                    <td className="px-4 py-3 text-xs font-medium">
                      {getRoleLabel(s.role)}
                    </td>
                    <td className="px-4 py-3 text-xs text-stone-600">
                      {s._count.assignedTasks} tasks • {s._count.assignedEnquiries} enquiries
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={s.isActive ? "ACTIVE" : "SUSPENDED"} />
                    </td>
                    <td className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleActive(s.id, s.isActive)}
                        className="btn-secondary py-1 text-xs"
                      >
                        {s.isActive ? "Deactivate" : "Reactivate"}
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* Staff Activity Log */}
      <div className="card-surface p-6">
        <div className="flex items-center gap-2">
          <Shield className="h-5 w-5 text-winelands-700" />
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Staff Activity &amp; Security Audit Log
          </h2>
        </div>
        <div className="mt-4 max-h-80 divide-y divide-stone-100 overflow-y-auto">
          {data.activityLogs.map((a: any) => (
            <div key={a.id} className="flex items-center justify-between py-2.5 text-xs">
              <div>
                <span className="font-semibold text-karoo-900">{a.action}</span>{" "}
                <span className="text-stone-500">
                  by {a.actorEmail} ({a.actorRole}) • {a.entityType}
                </span>
              </div>
              <span className="text-stone-400">{formatDateTimeZA(a.createdAt)}</span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
