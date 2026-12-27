import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function StatusBadge({
  status,
  label,
}: {
  status: string;
  label?: string;
}) {
  const s = status.toUpperCase();
  let tone = "bg-stone-100 text-stone-700 border border-stone-200";
  if (
    [
      "ACTIVE",
      "PAID",
      "OPTED_IN",
      "BOOKING_CONFIRMED",
      "COMPLETED",
      "CONFIRMED",
      "CHECKED_OUT",
      "DELIVERED",
      "SENT",
      "POSITIVE",
      "RESOLVED",
      "REDEEMED",
      "ISSUED",
    ].includes(s)
  ) {
    tone = "bg-emerald-50 text-emerald-800 border border-emerald-200";
  } else if (
    [
      "PENDING",
      "ONBOARDING",
      "SCHEDULED",
      "RUNNING",
      "AWAITING_CONFIRMATION",
      "QUOTATION_SENT",
      "CONTACTED",
      "PREPARED_MANUAL",
      "IN_PROGRESS",
      "NEUTRAL",
      "MEDIUM",
      "HIGH",
      "TRIAL",
    ].includes(s)
  ) {
    tone = "bg-amber-50 text-amber-800 border border-amber-200";
  } else if (
    [
      "SUSPENDED",
      "CANCELLED",
      "OVERDUE",
      "OPTED_OUT",
      "BOOKING_LOST",
      "FAILED",
      "BLOCKED_NO_CONSENT",
      "BLOCKED_KILL_SWITCH",
      "NEGATIVE",
      "URGENT",
      "PAST_DUE",
      "CRITICAL",
      "ERROR",
    ].includes(s)
  ) {
    tone = "bg-red-50 text-red-700 border border-red-200";
  } else if (
    ["NEW_ENQUIRY", "TODO", "NEW", "GENERATED_BY_GUESTLOOP", "VIP"].includes(s)
  ) {
    tone = "bg-winelands-50 text-winelands-800 border border-winelands-200";
  }

  return (
    <span className={cn("badge whitespace-nowrap", tone)}>
      {label || status.replace(/_/g, " ")}
    </span>
  );
}

export function KpiCard({
  title,
  value,
  subtitle,
  accent = "default",
}: {
  title: string;
  value: string;
  subtitle?: string;
  accent?: "default" | "green" | "terracotta" | "red";
}) {
  const accentBar =
    accent === "green"
      ? "border-l-4 border-l-winelands-700"
      : accent === "terracotta"
      ? "border-l-4 border-l-terracotta-500"
      : accent === "red"
      ? "border-l-4 border-l-red-600"
      : "";

  return (
    <div className={cn("card-surface p-5", accentBar)}>
      <p className="text-xs font-semibold uppercase tracking-wider text-stone-500">
        {title}
      </p>
      <p className="mt-2 text-2xl font-bold tracking-tight text-karoo-900">
        {value}
      </p>
      {subtitle && (
        <p className="mt-1 text-xs text-stone-500">{subtitle}</p>
      )}
    </div>
  );
}
