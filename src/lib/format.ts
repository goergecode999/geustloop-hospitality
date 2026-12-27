import { format, subDays } from "date-fns";

export function formatZar(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return "R0.00";
  return `R${num.toLocaleString("en-ZA", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatZarCompact(amount: number | string | null | undefined): string {
  const num = Number(amount ?? 0);
  if (!Number.isFinite(num)) return "R0";
  if (Math.abs(num) >= 1_000_000) {
    return `R${(num / 1_000_000).toFixed(1)}M`;
  }
  if (Math.abs(num) >= 1_000) {
    return `R${(num / 1_000).toFixed(1)}k`;
  }
  return `R${Math.round(num).toLocaleString("en-ZA")}`;
}

export function formatDateZA(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, "dd MMM yyyy");
}

export function formatDateTimeZA(date: Date | string | null | undefined): string {
  if (!date) return "—";
  const d = typeof date === "string" ? new Date(date) : date;
  if (Number.isNaN(d.getTime())) return "—";
  return format(d, "dd MMM yyyy, HH:mm");
}

export function normalisePhone(phone: string | null | undefined): string | null {
  if (!phone) return null;
  const stripped = phone.replace(/[^\d+]/g, "");
  if (!stripped) return null;
  // Normalise South African local numbers (082...) to +2782...
  if (stripped.startsWith("0") && stripped.length === 10) {
    return `+27${stripped.slice(1)}`;
  }
  if (stripped.startsWith("27") && stripped.length === 11) {
    return `+${stripped}`;
  }
  return stripped;
}

export function phoneToWhatsAppDigits(phone: string | null | undefined): string {
  if (!phone) return "";
  return phone.replace(/\D/g, "");
}

export function calculateNights(checkIn: Date, checkOut: Date): number {
  const diffMs = checkOut.getTime() - checkIn.getTime();
  return Math.max(1, Math.round(diffMs / (1000 * 60 * 60 * 24)));
}

export function renderTemplateString(
  template: string,
  vars: Record<string, string | number | null | undefined>
): string {
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_, key: string) => {
    const val = vars[key];
    if (val === undefined || val === null || val === "") {
      return "";
    }
    return String(val);
  });
}

export function buildGuestTemplateVars(
  guest: {
    fullName: string;
    email?: string | null;
    loyaltyPoints?: number;
    totalStays?: number;
    lastCheckoutDate?: Date | null;
    preferredRoomType?: string | null;
    unsubscribeToken?: string;
  },
  propertyName: string,
  appUrl = process.env.APP_URL || "http://localhost:3000"
): Record<string, string> {
  const firstName = guest.fullName.split(" ")[0] || guest.fullName;
  return {
    guest_name: guest.fullName,
    first_name: firstName,
    property_name: propertyName,
    last_stay_date: guest.lastCheckoutDate
      ? formatDateZA(guest.lastCheckoutDate)
      : "your recent visit",
    accommodation_type: guest.preferredRoomType || "Luxury Suite",
    loyalty_points: String(guest.loyaltyPoints ?? 0),
    total_stays: String(guest.totalStays ?? 1),
    unsubscribe_url: guest.unsubscribeToken
      ? `${appUrl}/unsubscribe/${guest.unsubscribeToken}`
      : `${appUrl}/privacy-policy`,
  };
}

export function daysAgo(days: number): Date {
  return subDays(new Date(), days);
}

export function daysFromNow(days: number): Date {
  return new Date(Date.now() + days * 24 * 60 * 60 * 1000);
}

export const CHANNEL_LABELS: Record<string, string> = {
  DIRECT_GUESTLOOP: "Direct (GuestLoop Campaign)",
  DIRECT_WEBSITE: "Direct Website",
  DIRECT_PHONE: "Direct Phone / Email",
  DIRECT_WALKIN: "Walk-In",
  BOOKING_COM: "Booking.com",
  AIRBNB: "Airbnb",
  LEKKESLAAP: "LekkeSlaap",
  EXPEDIA: "Expedia",
  CORPORATE_ACCOUNT: "Corporate Account",
  OTHER_OTA: "Other OTA",
};

export const PROPERTY_TYPE_LABELS: Record<string, string> = {
  GUESTHOUSE: "Guesthouse",
  BOUTIQUE_HOTEL: "Boutique Hotel",
  BNB: "Bed & Breakfast",
  SAFARI_LODGE: "Safari Lodge",
  SELF_CATERING: "Self-Catering",
  RESORT: "Resort",
  CORPORATE_ACCOMMODATION: "Corporate Accommodation",
};

export const ENQUIRY_STATUS_LABELS: Record<string, string> = {
  NEW_ENQUIRY: "New Enquiry",
  CONTACTED: "Contacted",
  QUOTATION_SENT: "Quotation Sent",
  AWAITING_CONFIRMATION: "Awaiting Confirmation",
  BOOKING_CONFIRMED: "Booking Confirmed",
  BOOKING_LOST: "Booking Lost",
  CANCELLED: "Cancelled",
};
