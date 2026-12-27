"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import {
  LayoutDashboard,
  Users,
  Layers,
  MessageSquare,
  Workflow,
  CalendarCheck2,
  Award,
  Star,
  Sparkles,
  BarChart3,
  UserCog,
  Settings,
  LogOut,
  Menu,
  X,
  AlertOctagon,
  ExternalLink,
} from "lucide-react";
import { getRoleLabel } from "@/lib/rbac";

const PORTAL_NAV = [
  { href: "/portal", label: "Dashboard", icon: LayoutDashboard },
  { href: "/portal/guests", label: "Guest CRM", icon: Users },
  { href: "/portal/segments", label: "Segmentation", icon: Layers },
  { href: "/portal/communications", label: "Communications", icon: MessageSquare },
  { href: "/portal/workflows", label: "Retention Workflows", icon: Workflow },
  { href: "/portal/enquiries", label: "Direct Bookings", icon: CalendarCheck2 },
  { href: "/portal/loyalty", label: "Loyalty & Referrals", icon: Award },
  { href: "/portal/feedback", label: "Guest Feedback", icon: Star },
  { href: "/portal/intelligence", label: "AI Intelligence", icon: Sparkles },
  { href: "/portal/reports", label: "Reports & Attribution", icon: BarChart3 },
  { href: "/portal/staff", label: "Staff & Roles", icon: UserCog },
  { href: "/portal/settings", label: "Settings & POPIA", icon: Settings },
];

interface MeResponse {
  user: {
    id: string;
    email: string;
    fullName: string;
    role: string;
    organizationId: string | null;
    organization: {
      id: string;
      name: string;
      city: string | null;
      province: string | null;
      outboundMarketingPaused: boolean;
      status: string;
    } | null;
  };
  permissions: string[];
}

export function PortalShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [sidebarOpen, setSidebarOpen] = useState(false);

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
  }, [router]);

  async function handleLogout() {
    await fetch("/api/auth/logout", { method: "POST" });
    router.replace("/login");
  }

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-ivory-50">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-4 border-winelands-700 border-t-transparent" />
          <p className="mt-3 text-sm font-medium text-stone-600">
            Loading GuestLoop Client Portal...
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen bg-ivory-50">
      {/* Mobile overlay */}
      {sidebarOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 lg:hidden"
          onClick={() => setSidebarOpen(false)}
        />
      )}

      {/* Sidebar */}
      <aside
        className={`fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-stone-200 bg-ivory-100 transition-transform lg:static lg:translate-x-0 ${
          sidebarOpen ? "translate-x-0" : "-translate-x-full"
        }`}
      >
        <div className="flex items-center justify-between border-b border-stone-200 px-5 py-4">
          <Link href="/portal" className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-winelands-700 text-white">
              <span className="font-serif text-lg font-bold">G</span>
            </div>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-karoo-900">
                {me?.user.organization?.name || "GuestLoop Portal"}
              </p>
              <p className="truncate text-[11px] font-medium text-winelands-700">
                {me?.user.organization?.city || "South Africa"} • Guest Portal
              </p>
            </div>
          </Link>
          <button
            type="button"
            onClick={() => setSidebarOpen(false)}
            className="rounded p-1 text-stone-500 lg:hidden"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <nav className="flex-1 space-y-0.5 overflow-y-auto px-3 py-4">
          {PORTAL_NAV.map((item) => {
            const Icon = item.icon;
            const active =
              item.href === "/portal"
                ? pathname === "/portal"
                : pathname.startsWith(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={() => setSidebarOpen(false)}
                className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${
                  active
                    ? "bg-winelands-700 text-white shadow-sm"
                    : "text-stone-700 hover:bg-ivory-200 hover:text-karoo-900"
                }`}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span className="truncate">{item.label}</span>
              </Link>
            );
          })}
        </nav>

        <div className="border-t border-stone-200 p-4">
          <div className="rounded-xl bg-white p-3 shadow-sm">
            <p className="truncate text-xs font-semibold text-karoo-900">
              {me?.user.fullName}
            </p>
            <p className="truncate text-[11px] text-stone-500">{me?.user.email}</p>
            <span className="mt-1.5 inline-block rounded-md bg-winelands-50 px-2 py-0.5 text-[10px] font-semibold text-winelands-800">
              {me?.user.role ? getRoleLabel(me.user.role as never) : ""}
            </span>
          </div>
          <div className="mt-3 flex items-center justify-between text-xs">
            <Link
              href="/"
              className="inline-flex items-center gap-1 text-stone-500 hover:text-stone-800"
            >
              <ExternalLink className="h-3.5 w-3.5" /> Website
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1 font-medium text-red-600 hover:text-red-700"
            >
              <LogOut className="h-3.5 w-3.5" /> Sign Out
            </button>
          </div>
        </div>
      </aside>

      {/* Main Content */}
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex items-center justify-between border-b border-stone-200 bg-white/90 px-4 py-3 backdrop-blur sm:px-6">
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
              <p className="text-xs font-semibold uppercase tracking-wider text-winelands-700">
                Guesthouse Client Portal
              </p>
              <p className="text-sm font-bold text-karoo-900">
                {me?.user.organization?.name}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <span className="hidden rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-800 sm:inline-flex">
              POPIA Isolated Tenant
            </span>
            <Link href="/portal/guests" className="btn-primary hidden py-1.5 text-xs sm:inline-flex">
              + Add Guest
            </Link>
          </div>
        </header>

        {me?.user.organization?.outboundMarketingPaused && (
          <div className="flex items-center gap-2 border-b border-red-200 bg-red-50 px-6 py-2.5 text-xs font-medium text-red-800">
            <AlertOctagon className="h-4 w-4 shrink-0" />
            <span>
              Outbound Marketing Emergency Stop is ACTIVE for this establishment. Automated
              marketing workflows and campaigns are paused until re-enabled in Settings.
            </span>
          </div>
        )}

        <main className="flex-1 p-4 sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
