"use client";

import { useEffect, useState } from "react";
import { UserPlus } from "lucide-react";
import { StatusBadge } from "@/components/ui";
import { formatDateTimeZA, PROPERTY_TYPE_LABELS } from "@/lib/format";

export default function AdminStaffPage() {
  const [staff, setStaff] = useState<any[]>([]);
  const [matrix, setMatrix] = useState<Record<string, string[]>>({});
  const [form, setForm] = useState({
    fullName: "",
    email: "",
    password: "",
    role: "ADMIN_STAFF",
    phone: "",
  });
  const [msg, setMsg] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    const res = await fetch("/api/admin/staff");
    if (res.ok) {
      const data = await res.json();
      setStaff(data.staff || []);
      setMatrix(data.permissionsMatrix || {});
    }
  }

  useEffect(() => {
    void load();
  }, []);

  async function createStaff(e: React.FormEvent) {
    e.preventDefault();
    setSaving(true);
    setMsg("");
    const res = await fetch("/api/admin/staff", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(form),
    });
    const data = await res.json();
    setSaving(false);
    if (!res.ok) {
      setMsg(data.error || "Could not create staff account");
      return;
    }
    setMsg(`Created platform staff account ${data.user.email} (${data.user.role}).`);
    setForm({ fullName: "", email: "", password: "", role: "ADMIN_STAFF", phone: "" });
    await load();
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-serif text-3xl font-bold text-karoo-900">
          GuestLoop Internal Staff &amp; Role Permissions
        </h1>
        <p className="mt-1 text-sm text-stone-600">
          Manage Super Administrators, Operations Administrators, and Support Specialists with full audit logging.
        </p>
      </div>

      {msg && (
        <div className="rounded-xl border border-winelands-200 bg-winelands-50 px-4 py-3 text-sm text-winelands-900">
          {msg}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <form onSubmit={createStaff} className="card-surface space-y-4 p-6 lg:col-span-4">
          <h2 className="font-serif text-xl font-bold text-karoo-900">
            Create Platform Staff Account
          </h2>
          <div>
            <label className="mb-1 block text-xs font-semibold">Full Name *</label>
            <input
              required
              value={form.fullName}
              onChange={(e) => setForm({ ...form, fullName: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Email Address *</label>
            <input
              required
              type="email"
              value={form.email}
              onChange={(e) => setForm({ ...form, email: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Initial Password (min 8 chars) *</label>
            <input
              required
              type="password"
              minLength={8}
              value={form.password}
              onChange={(e) => setForm({ ...form, password: e.target.value })}
              className="input-field"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs font-semibold">Role</label>
            <select
              value={form.role}
              onChange={(e) => setForm({ ...form, role: e.target.value })}
              className="input-field"
            >
              <option value="SUPER_ADMIN">Super Administrator</option>
              <option value="ADMIN_STAFF">GuestLoop Administrator</option>
              <option value="SUPPORT_AGENT">Support Specialist</option>
            </select>
          </div>
          <button type="submit" disabled={saving} className="btn-primary w-full">
            <UserPlus className="h-4 w-4" /> {saving ? "Creating..." : "Create Staff Account"}
          </button>
        </form>

        <div className="card-surface overflow-hidden lg:col-span-8">
          <div className="border-b border-stone-200 px-6 py-4">
            <h2 className="font-serif text-xl font-bold text-karoo-900">
              Active Platform Administrators ({staff.length})
            </h2>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-stone-200 bg-ivory-50 text-xs uppercase text-stone-500">
                <tr>
                  <th className="px-6 py-3">Name</th>
                  <th className="px-4 py-3">Role</th>
                  <th className="px-4 py-3">Permissions Count</th>
                  <th className="px-4 py-3">Last Login</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-stone-100">
                {staff.map((u) => (
                  <tr key={u.id}>
                    <td className="px-6 py-3.5">
                      <p className="font-semibold text-karoo-900">{u.fullName}</p>
                      <p className="text-xs text-stone-500">{u.email}</p>
                    </td>
                    <td className="px-4 py-3.5">
                      <StatusBadge status={u.role} />
                    </td>
                    <td className="px-4 py-3.5 text-xs text-stone-600">
                      {(matrix[u.role] || []).length} granular permissions
                    </td>
                    <td className="px-4 py-3.5 text-xs text-stone-500">
                      {formatDateTimeZA(u.lastLoginAt)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </div>
  );
}
