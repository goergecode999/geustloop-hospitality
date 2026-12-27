import { prisma } from "./prisma";
import { Guest, Booking, ConsentStatus, TravellerType, BookingChannel } from "@prisma/client";

export interface SegmentRules {
  minStays?: number;
  maxStays?: number;
  minNights?: number;
  marketingConsent?: ConsentStatus;
  inactiveDays?: number;
  maxInactiveDays?: number;
  travellerTypes?: TravellerType[];
  channels?: BookingChannel[];
  minSpendZar?: number;
  isVip?: boolean;
  countries?: string[];
  tags?: string[];
}

export type GuestWithBookings = Guest & {
  bookings: Pick<
    Booking,
    "id" | "nights" | "bookingChannel" | "accommodationType" | "totalValueZar" | "status" | "checkOutDate"
  >[];
};

export interface SystemSegmentDef {
  slug: string;
  name: string;
  description: string;
  rules: SegmentRules;
  matcher: (g: GuestWithBookings, now: Date) => boolean;
}

function daysBetween(later: Date, earlier: Date | null): number {
  if (!earlier) return 9999;
  return Math.floor((later.getTime() - earlier.getTime()) / (1000 * 60 * 60 * 24));
}

export const SYSTEM_SEGMENTS: SystemSegmentDef[] = [
  {
    slug: "first-time-guests",
    name: "First-Time Guests",
    description: "Guests who have completed exactly one stay at your establishment.",
    rules: { minStays: 1, maxStays: 1 },
    matcher: (g) => g.totalStays === 1,
  },
  {
    slug: "returning-guests",
    name: "Returning Guests",
    description: "Previous guests who have returned for two or more completed stays.",
    rules: { minStays: 2 },
    matcher: (g) => g.totalStays >= 2,
  },
  {
    slug: "frequent-travellers",
    name: "Frequent Travellers",
    description: "Loyal repeat visitors with three or more completed stays.",
    rules: { minStays: 3 },
    matcher: (g) => g.totalStays >= 3,
  },
  {
    slug: "business-travellers",
    name: "Business Travellers",
    description: "Guests profiled as individual business travellers.",
    rules: { travellerTypes: ["BUSINESS"] },
    matcher: (g) => g.travellerType === "BUSINESS",
  },
  {
    slug: "holiday-travellers",
    name: "Holiday Travellers",
    description: "Leisure, couple, and holiday travellers.",
    rules: { travellerTypes: ["HOLIDAY", "COUPLE", "SOLO"] },
    matcher: (g) => ["HOLIDAY", "COUPLE", "SOLO"].includes(g.travellerType),
  },
  {
    slug: "family-visitors",
    name: "Family Visitors",
    description: "Families travelling with children or multi-guest family bookings.",
    rules: { travellerTypes: ["FAMILY"] },
    matcher: (g) => g.travellerType === "FAMILY",
  },
  {
    slug: "corporate-customers",
    name: "Corporate Customers",
    description: "Corporate account bookers and executive retreat coordinators.",
    rules: { travellerTypes: ["CORPORATE"], channels: ["CORPORATE_ACCOUNT"] },
    matcher: (g) =>
      g.travellerType === "CORPORATE" ||
      g.bookings.some((b) => b.bookingChannel === "CORPORATE_ACCOUNT"),
  },
  {
    slug: "vip-customers",
    name: "VIP Customers",
    description: "Flagged VIPs or high lifetime value repeat guests.",
    rules: { isVip: true },
    matcher: (g) => g.isVip || Number(g.totalSpendZar) >= 25000 || g.totalStays >= 5,
  },
  {
    slug: "inactive-customers",
    name: "Inactive Customers (90+ Days)",
    description: "Previous guests who have not checked out in the last 90 days.",
    rules: { minStays: 1, inactiveDays: 90 },
    matcher: (g, now) =>
      g.totalStays >= 1 && daysBetween(now, g.lastCheckoutDate) >= 90,
  },
  {
    slug: "lapsed-6-months",
    name: "Not Returned in 6 Months",
    description: "Previous guests with no stay recorded in at least 180 days.",
    rules: { minStays: 1, inactiveDays: 180 },
    matcher: (g, now) =>
      g.totalStays >= 1 && daysBetween(now, g.lastCheckoutDate) >= 180,
  },
  {
    slug: "lapsed-12-months",
    name: "Not Returned in 12 Months",
    description: "Previous guests with no stay recorded in at least 365 days.",
    rules: { minStays: 1, inactiveDays: 365 },
    matcher: (g, now) =>
      g.totalStays >= 1 && daysBetween(now, g.lastCheckoutDate) >= 365,
  },
  {
    slug: "opted-out-marketing",
    name: "Opted Out of Marketing",
    description: "Guests who have opted out of promotional communications (POPIA protected).",
    rules: { marketingConsent: "OPTED_OUT" },
    matcher: (g) => g.marketingConsentStatus === "OPTED_OUT",
  },
];

export function matchesSegmentRules(
  guest: GuestWithBookings,
  rules: SegmentRules,
  now: Date = new Date()
): boolean {
  if (guest.isArchived || guest.anonymisedAt) return false;

  if (rules.minStays !== undefined && guest.totalStays < rules.minStays) {
    return false;
  }
  if (rules.maxStays !== undefined && guest.totalStays > rules.maxStays) {
    return false;
  }
  if (rules.minNights !== undefined) {
    const maxBookingNights = Math.max(
      guest.totalNights,
      ...guest.bookings.map((b) => b.nights),
      0
    );
    const hasMinNightsStay = guest.bookings.some((b) => b.nights >= rules.minNights!);
    if (!hasMinNightsStay && maxBookingNights < rules.minNights) {
      return false;
    }
  }
  if (rules.marketingConsent !== undefined && guest.marketingConsentStatus !== rules.marketingConsent) {
    return false;
  }
  if (rules.inactiveDays !== undefined) {
    if (daysBetween(now, guest.lastCheckoutDate) < rules.inactiveDays) {
      return false;
    }
  }
  if (rules.maxInactiveDays !== undefined) {
    if (daysBetween(now, guest.lastCheckoutDate) > rules.maxInactiveDays) {
      return false;
    }
  }
  if (rules.travellerTypes && rules.travellerTypes.length > 0) {
    if (!rules.travellerTypes.includes(guest.travellerType)) {
      return false;
    }
  }
  if (rules.channels && rules.channels.length > 0) {
    const hasChannel = guest.bookings.some((b) => rules.channels!.includes(b.bookingChannel));
    if (!hasChannel) return false;
  }
  if (rules.minSpendZar !== undefined && Number(guest.totalSpendZar) < rules.minSpendZar) {
    return false;
  }
  if (rules.isVip !== undefined && guest.isVip !== rules.isVip) {
    return false;
  }
  if (rules.countries && rules.countries.length > 0) {
    const guestCountry = (guest.country || "").toLowerCase();
    if (!rules.countries.some((c) => guestCountry.includes(c.toLowerCase()))) {
      return false;
    }
  }
  if (rules.tags && rules.tags.length > 0) {
    const guestTags = guest.categoryTags.map((t) => t.toLowerCase());
    if (!rules.tags.some((t) => guestTags.includes(t.toLowerCase()))) {
      return false;
    }
  }
  return true;
}

export async function ensureSystemSegments(organizationId: string) {
  const existing = await prisma.segment.findMany({
    where: { organizationId, type: "SYSTEM" },
    select: { slug: true },
  });
  const existingSlugs = new Set(existing.map((e) => e.slug));

  const toCreate = SYSTEM_SEGMENTS.filter((s) => !existingSlugs.has(s.slug));
  if (toCreate.length > 0) {
    await prisma.segment.createMany({
      data: toCreate.map((s) => ({
        organizationId,
        name: s.name,
        slug: s.slug,
        description: s.description,
        type: "SYSTEM",
        rules: s.rules as object,
      })),
      skipDuplicates: true,
    });
  }
}

export async function evaluateSegmentGuests(
  organizationId: string,
  rules: SegmentRules,
  segmentSlug?: string
): Promise<GuestWithBookings[]> {
  const guests = await prisma.guest.findMany({
    where: {
      organizationId,
      isArchived: false,
      anonymisedAt: null,
      mergedIntoGuestId: null,
    },
    include: {
      bookings: {
        select: {
          id: true,
          nights: true,
          bookingChannel: true,
          accommodationType: true,
          totalValueZar: true,
          status: true,
          checkOutDate: true,
        },
      },
    },
    orderBy: { updatedAt: "desc" },
  });

  const now = new Date();
  if (segmentSlug) {
    const sys = SYSTEM_SEGMENTS.find((s) => s.slug === segmentSlug);
    if (sys) {
      return guests.filter((g) => sys.matcher(g, now));
    }
  }

  return guests.filter((g) => matchesSegmentRules(g, rules, now));
}

export async function getAllSegmentCounts(organizationId: string) {
  await ensureSystemSegments(organizationId);
  const guests = await prisma.guest.findMany({
    where: {
      organizationId,
      isArchived: false,
      anonymisedAt: null,
      mergedIntoGuestId: null,
    },
    include: {
      bookings: {
        select: {
          id: true,
          nights: true,
          bookingChannel: true,
          accommodationType: true,
          totalValueZar: true,
          status: true,
          checkOutDate: true,
        },
      },
    },
  });

  const segments = await prisma.segment.findMany({
    where: { organizationId },
    orderBy: [{ type: "asc" }, { name: "asc" }],
  });

  const now = new Date();

  return segments.map((seg) => {
    const sys = SYSTEM_SEGMENTS.find((s) => s.slug === seg.slug);
    const rules = (seg.rules ?? {}) as SegmentRules;
    const count = sys
      ? guests.filter((g) => sys.matcher(g, now)).length
      : guests.filter((g) => matchesSegmentRules(g, rules, now)).length;
    const consentedCount = sys
      ? guests.filter((g) => sys.matcher(g, now) && g.marketingConsentStatus === "OPTED_IN").length
      : guests.filter(
          (g) => matchesSegmentRules(g, rules, now) && g.marketingConsentStatus === "OPTED_IN"
        ).length;

    return {
      ...seg,
      guestCount: count,
      marketingEligibleCount: consentedCount,
    };
  });
}
