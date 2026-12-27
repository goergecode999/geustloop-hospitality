"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Building2,
  CreditCard,
  Wallet,
  Megaphone,
  Shield,
  ServerCog,
  LogOut,
  Menu,
  X,
  AlertOctagon,
  ExternalLink,
} from "lucide-react";
import { getRoleLabel } from "@/lib/rbac";

const ADMIN_NAV = [
  { href: "/admin", label: "Business Overview", icon: LayoutDashboard },
  { href: "/admin/clients", label: "Client Guesthouses", icon: Building2 },
  { href: "/admin/subscriptions", label: "Subscriptions & Invoices", icon: CreditCard },
  { href: "/admin/financials", label: "Financial Dashboard", icon: Wallet },
  { href: "/admin/campaigns", label: "Campaign Oversight", icon: Megaphone },
  { href: "/admin/staff", label: "Admin Staff & RBAC", icon: Shield },
  { href: "/admin/system", label: "System, Leads & Audit", icon: ServerCog },
];

interface MeResponse {
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    organizationId: string | null;
  };
}

export function AdminShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [globalStopped, setGlobalStopped] = useState(false);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => (r.ok ? r.json() : Promise.reject()))
      .then((data: MeResponse) => {
        setMe(data);
        setLoading(false);
      })
      .catch(() => {
        router.replace("/login");
      });

    fetch("/api/health")
      .then((r) => (r.ok ? r.json() : null))
      .then((h) => {
        if (h) setGlobalStopped(Boolean(h.globalEmergencyMarketingStop));
      })
      .catch(() => {});
  }, [router]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-karoo-900 text-white">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-terracotta-400 border-t-transparent" />
          <p className="mt-3 text-sm text-stone-300">
            Loading GuestLoop Administration Control Centre...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-ivory-50">
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/50 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col bg-karoo-900 text-stone-200 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-stone-800 px-5 py-4">
          <Link href="/admin" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-winelands-600 text-white">
              <span className="font-serif text-lg font-bold">G</span>
            </div>
            <div>
              <p className="text-sm font-bold leading-none text-white">GuestLoop</p>
              <p className="mt-0.5 text-[10px] font-semibold uppercase tracking-widest text-terracotta-400">
                Admin Control
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-stone-400 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-1 overflow-y-auto px-3 py-4">
          {ADMIN_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/admin"
                ? pathname === "/admin"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-winelands-700 text-white"
                    : "text-stone-300 hover:bg-stone-800 hover:text-white"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-stone-800 p-4">
          <div className="rounded-xl bg-stone-800/70 p-3">
            <p className="truncate text-xs font-semibold text-white">
              {me?.user.fullName}
            </p>
            <p className="truncate text-[11px] text-stone-400">{me?.user.email}</p>
            <span className="mt-1.5 inline-block rounded-md bg-terracotta-500/20 px-2 py-0.5 text-[10px] font-semibold text-terracotta-400">
              {me?.user.role ? getRoleLabel(me.user.role as never) : ""}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-stone-400 hover:text-white"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Public Site
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 font-medium text-red-400 hover:text-red-300"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white/95 px-4 py-3 backdrop-blur sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setSidebarOpen(true)}
              className="rounded-lg p-2 text-stone-600 hover:bg-stone-100 lg:hidden"
              aria-label="Open navigation"
            >
              <Menu className="h-5 w-5" />
            </button>
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-terracotta-600">
                GuestLoop Administration Portal
              </p>
              <p className="text-sm font-bold text-karoo-900">
                Multi-Tenant Hospitality Retention Control Centre
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3">
            {globalStopped ? (
              <Link
                href="/admin/system"
                className="inline-flex items-center gap-1.5 rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white"
              >
                <AlertOctagon className="h-3.5 w-3.5" />
                GLOBAL MARKETING STOPPED
              </Link>
            ) : (
              <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 sm:inline-flex">
                All Systems Operational
              </span>
            )}
          </div>
        </header>

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
