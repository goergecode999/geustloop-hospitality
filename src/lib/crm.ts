import { prisma } from "./prisma";
import { Prisma, ConsentStatus, TravellerType } from "@prisma/client";
import { normalisePhone } from "./format";
import { awardStayLoyaltyPoints } from "./loyalty";
import { logAudit } from "./audit";

export async function recalculateGuestMetrics(
  organizationId: string,
  guestId: string,
  awardNewBookingId?: { id: string; totalValueZar: number; bookingReference: string }
) {
  const bookings = await prisma.booking.findMany({
    where: {
      organizationId,
      guestId,
      status: { in: ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"] },
    },
    orderBy: { checkInDate: "asc" },
  });

  const totalStays = bookings.length;
  const totalNights = bookings.reduce((sum, b) => sum + b.nights, 0);
  const totalSpendZar = bookings.reduce((sum, b) => sum + Number(b.totalValueZar), 0);
  const firstStayDate = bookings[0]?.checkInDate ?? null;
  const lastBooking = bookings[bookings.length - 1];
  const lastStayDate = lastBooking?.checkInDate ?? null;
  const lastCheckoutDate = lastBooking?.checkOutDate ?? null;

  const updated = await prisma.guest.update({
    where: { id: guestId, organizationId },
    data: {
      totalStays,
      totalNights,
      totalSpendZar,
      firstStayDate,
      lastStayDate,
      lastCheckoutDate,
      preferredRoomType: lastBooking?.accommodationType ?? undefined,
    },
  });

  if (awardNewBookingId && totalSpendZar > 0) {
    await awardStayLoyaltyPoints(
      organizationId,
      guestId,
      awardNewBookingId.id,
      awardNewBookingId.totalValueZar,
      awardNewBookingId.bookingReference
    );
  }

  return updated;
}

export async function findDuplicateGuests(
  organizationId: string,
  email?: string | null,
  phone?: string | null,
  excludeGuestId?: string
) {
  const cleanEmail = email?.trim().toLowerCase() || null;
  const normPhone = normalisePhone(phone);

  if (!cleanEmail && !normPhone) return [];

  const orClauses: Prisma.GuestWhereInput[] = [];
  if (cleanEmail) {
    orClauses.push({ email: { equals: cleanEmail, mode: "insensitive" } });
  }
  if (normPhone) {
    orClauses.push({ normalisedPhone: normPhone });
  }

  return prisma.guest.findMany({
    where: {
      organizationId,
      mergedIntoGuestId: null,
      anonymisedAt: null,
      id: excludeGuestId ? { not: excludeGuestId } : undefined,
      OR: orClauses,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      normalisedPhone: true,
      totalStays: true,
      totalSpendZar: true,
      lastCheckoutDate: true,
      marketingConsentStatus: true,
    },
  });
}

export async function scanAllDuplicates(organizationId: string) {
  const guests = await prisma.guest.findMany({
    where: {
      organizationId,
      isArchived: false,
      mergedIntoGuestId: null,
      anonymisedAt: null,
    },
    select: {
      id: true,
      fullName: true,
      email: true,
      phone: true,
      normalisedPhone: true,
      totalStays: true,
      totalSpendZar: true,
      createdAt: true,
    },
    orderBy: { createdAt: "asc" },
  });

  const emailGroups = new Map<string, typeof guests>();
  const phoneGroups = new Map<string, typeof guests>();

  for (const g of guests) {
    if (g.email) {
      const k = g.email.trim().toLowerCase();
      const list = emailGroups.get(k) ?? [];
      list.push(g);
      emailGroups.set(k, list);
    }
    if (g.normalisedPhone) {
      const list = phoneGroups.get(g.normalisedPhone) ?? [];
      list.push(g);
      phoneGroups.set(g.normalisedPhone, list);
    }
  }

  const pairs: {
    matchType: "EMAIL" | "PHONE";
    matchKey: string;
    primary: (typeof guests)[number];
    duplicate: (typeof guests)[number];
  }[] = [];

  const seen = new Set<string>();

  for (const [key, list] of emailGroups.entries()) {
    if (list.length > 1) {
      const primary = list[0];
      for (let i = 1; i < list.length; i++) {
        const pairKey = `${primary.id}:${list[i].id}`;
        if (!seen.has(pairKey)) {
          seen.add(pairKey);
          pairs.push({ matchType: "EMAIL", matchKey: key, primary, duplicate: list[i] });
        }
      }
    }
  }

  for (const [key, list] of phoneGroups.entries()) {
    if (list.length > 1) {
      const primary = list[0];
      for (let i = 1; i < list.length; i++) {
        const pairKey = `${primary.id}:${list[i].id}`;
        if (!seen.has(pairKey)) {
          seen.add(pairKey);
          pairs.push({ matchType: "PHONE", matchKey: key, primary, duplicate: list[i] });
        }
      }
    }
  }

  return pairs;
}

export async function mergeDuplicateGuests(
  organizationId: string,
  primaryGuestId: string,
  duplicateGuestId: string,
  actor: { id: string; email: string; role: string }
) {
  if (primaryGuestId === duplicateGuestId) {
    throw new Error("Cannot merge a guest record into itself");
  }

  const [primary, duplicate] = await Promise.all([
    prisma.guest.findFirst({ where: { id: primaryGuestId, organizationId } }),
    prisma.guest.findFirst({ where: { id: duplicateGuestId, organizationId } }),
  ]);

  if (!primary || !duplicate) {
    throw new Error("Primary or duplicate guest not found in your organization");
  }

  await prisma.$transaction(async (tx) => {
    await tx.booking.updateMany({
      where: { organizationId, guestId: duplicateGuestId },
      data: { guestId: primaryGuestId },
    });
    await tx.consentRecord.updateMany({
      where: { organizationId, guestId: duplicateGuestId },
      data: { guestId: primaryGuestId },
    });
    await tx.guestNote.updateMany({
      where: { organizationId, guestId: duplicateGuestId },
      data: { guestId: primaryGuestId },
    });
    await tx.communicationLog.updateMany({
      where: { organizationId, guestId: duplicateGuestId },
      data: { guestId: primaryGuestId },
    });
    await tx.bookingEnquiry.updateMany({
      where: { organizationId, guestId: duplicateGuestId },
      data: { guestId: primaryGuestId },
    });
    await tx.guestFeedback.updateMany({
      where: { organizationId, guestId: duplicateGuestId },
      data: { guestId: primaryGuestId },
    });
    await tx.loyaltyTransaction.updateMany({
      where: { organizationId, guestId: duplicateGuestId },
      data: { guestId: primaryGuestId },
    });
    await tx.staffTask.updateMany({
      where: { organizationId, guestId: duplicateGuestId },
      data: { guestId: primaryGuestId },
    });

    const mergedTags = Array.from(
      new Set([...primary.categoryTags, ...duplicate.categoryTags])
    );
    const combinedNotes = [primary.notes, duplicate.notes, `[Merged record ${duplicate.fullName}]`]
      .filter(Boolean)
      .join("\n");

    // Respect POPIA opt-out: if either record opted out, preserve OPTED_OUT
    const consentStatus: ConsentStatus =
      primary.marketingConsentStatus === "OPTED_OUT" ||
      duplicate.marketingConsentStatus === "OPTED_OUT"
        ? "OPTED_OUT"
        : primary.marketingConsentStatus === "OPTED_IN" ||
          duplicate.marketingConsentStatus === "OPTED_IN"
        ? "OPTED_IN"
        : "UNKNOWN";

    await tx.guest.update({
      where: { id: primaryGuestId },
      data: {
        email: primary.email || duplicate.email,
        phone: primary.phone || duplicate.phone,
        normalisedPhone: primary.normalisedPhone || duplicate.normalisedPhone,
        country: primary.country || duplicate.country,
        categoryTags: mergedTags,
        notes: combinedNotes,
        loyaltyPoints: primary.loyaltyPoints + duplicate.loyaltyPoints,
        isVip: primary.isVip || duplicate.isVip,
        marketingConsentStatus: consentStatus,
      },
    });

    await tx.guest.update({
      where: { id: duplicateGuestId },
      data: {
        isArchived: true,
        archivedAt: new Date(),
        mergedIntoGuestId: primaryGuestId,
      },
    });
  });

  await recalculateGuestMetrics(organizationId, primaryGuestId);

  await logAudit({
    organizationId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "GUESTS_MERGED",
    entityType: "Guest",
    entityId: primaryGuestId,
    details: { primaryGuestId, duplicateGuestId },
  });

  return prisma.guest.findUnique({ where: { id: primaryGuestId } });
}

export async function exportGuestPopiaDsar(organizationId: string, guestId: string) {
  const guest = await prisma.guest.findFirst({
    where: { id: guestId, organizationId },
    include: {
      bookings: true,
      consentRecords: { orderBy: { recordedAt: "desc" } },
      guestNotes: { orderBy: { createdAt: "desc" } },
      communicationLogs: { orderBy: { createdAt: "desc" } },
      bookingEnquiries: { orderBy: { createdAt: "desc" } },
      guestFeedbacks: { orderBy: { createdAt: "desc" } },
      loyaltyTransactions: { orderBy: { createdAt: "desc" } },
    },
  });
  if (!guest) throw new Error("Guest not found");
  return {
    exportedAt: new Date().toISOString(),
    popiaNotice:
      "POPIA Section 23 Data Subject Access Request export generated by GuestLoop Hospitality Solutions.",
    personalInformation: guest,
  };
}

export async function deleteOrAnonymiseGuestPopia(
  organizationId: string,
  guestId: string,
  mode: "ANONYMISE" | "HARD_DELETE",
  actor: { id: string; email: string; role: string }
) {
  const guest = await prisma.guest.findFirst({
    where: { id: guestId, organizationId },
  });
  if (!guest) throw new Error("Guest not found");

  if (mode === "HARD_DELETE") {
    await prisma.guest.delete({ where: { id: guestId } });
  } else {
    await prisma.guest.update({
      where: { id: guestId },
      data: {
        fullName: `Anonymised Guest (${guestId.slice(-6)})`,
        email: null,
        phone: null,
        normalisedPhone: null,
        country: null,
        dietaryRequirements: null,
        specialRequests: null,
        notes: "[POPIA Erasure Completed]",
        marketingConsentStatus: "OPTED_OUT",
        isArchived: true,
        archivedAt: new Date(),
        anonymisedAt: new Date(),
      },
    });
  }

  await logAudit({
    organizationId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: mode === "HARD_DELETE" ? "GUEST_DELETED_POPIA" : "GUEST_ANONYMISED_POPIA",
    entityType: "Guest",
    entityId: guestId,
    details: { mode },
  });
}

export interface BulkImportRow {
  fullName: string;
  email?: string;
  phone?: string;
  country?: string;
  travellerType?: string;
  preferredRoomType?: string;
  notes?: string;
  marketingConsent?: string;
  consentMethod?: string;
  checkInDate?: string;
  checkOutDate?: string;
  accommodationType?: string;
  bookingReference?: string;
  bookingChannel?: string;
  bookingValueZar?: string | number;
}

export async function importGuestsBatch(
  organizationId: string,
  rows: BulkImportRow[],
  actor: { id: string; email: string; role: string }
) {
  const validTravellerTypes = new Set([
    "BUSINESS",
    "HOLIDAY",
    "FAMILY",
    "CORPORATE",
    "COUPLE",
    "SOLO",
  ]);
  const validChannels = new Set([
    "DIRECT_GUESTLOOP",
    "DIRECT_WEBSITE",
    "DIRECT_PHONE",
    "DIRECT_WALKIN",
    "BOOKING_COM",
    "AIRBNB",
    "LEKKESLAAP",
    "EXPEDIA",
    "CORPORATE_ACCOUNT",
    "OTHER_OTA",
  ]);

  const summary = {
    created: 0,
    updated: 0,
    bookingsCreated: 0,
    duplicatesDetected: 0,
    skipped: 0,
    errors: [] as { row: number; reason: string }[],
  };

  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    const fullName = row.fullName?.trim();
    const email = row.email?.trim().toLowerCase() || null;
    const phone = row.phone?.trim() || null;
    const normPhone = normalisePhone(phone);

    if (!fullName || (!email && !phone)) {
      summary.skipped++;
      summary.errors.push({
        row: i + 1,
        reason: "Missing fullName or both email and phone",
      });
      continue;
    }

    const existing = await findDuplicateGuests(organizationId, email, phone);
    let guestId: string;

    // POPIA compliance: NEVER assume historical booking data implies marketing consent!
    const rawConsent = (row.marketingConsent || "").trim().toUpperCase();
    let consentStatus: ConsentStatus = "UNKNOWN";
    if (["YES", "TRUE", "OPTED_IN", "1"].includes(rawConsent)) {
      consentStatus = "OPTED_IN";
    } else if (["NO", "FALSE", "OPTED_OUT", "UNSUBSCRIBED", "0"].includes(rawConsent)) {
      consentStatus = "OPTED_OUT";
    }

    const tType = (row.travellerType || "HOLIDAY").trim().toUpperCase();

    if (existing.length > 0) {
      summary.duplicatesDetected++;
      guestId = existing[0].id;
      await prisma.guest.update({
        where: { id: guestId },
        data: {
          country: row.country?.trim() || undefined,
          preferredRoomType: row.preferredRoomType?.trim() || undefined,
          marketingConsentStatus:
            consentStatus !== "UNKNOWN" ? consentStatus : undefined,
          marketingConsentDate:
            consentStatus === "OPTED_IN" ? new Date() : undefined,
          marketingConsentMethod:
            consentStatus !== "UNKNOWN"
              ? row.consentMethod?.trim() || "CSV/Excel Import"
              : undefined,
        },
      });
      summary.updated++;
    } else {
      const created = await prisma.guest.create({
        data: {
          organizationId,
          fullName,
          email,
          phone,
          normalisedPhone: normPhone,
          country: row.country?.trim() || "South Africa",
          travellerType: (validTravellerTypes.has(tType)
            ? tType
            : "HOLIDAY") as TravellerType,
          preferredRoomType: row.preferredRoomType?.trim() || null,
          notes: row.notes?.trim() || null,
          marketingConsentStatus: consentStatus,
          marketingConsentDate: consentStatus === "OPTED_IN" ? new Date() : null,
          marketingConsentMethod:
            consentStatus !== "UNKNOWN"
              ? row.consentMethod?.trim() || "CSV/Excel Import"
              : null,
        },
      });
      guestId = created.id;
      summary.created++;

      if (consentStatus !== "UNKNOWN") {
        await prisma.consentRecord.create({
          data: {
            organizationId,
            guestId,
            channel: "ALL",
            status: consentStatus,
            legalBasis:
              consentStatus === "OPTED_IN" ? "EXPLICIT_CONSENT" : "WITHDRAWN",
            source: row.consentMethod?.trim() || "CSV/Excel Import",
            recordedByUserId: actor.id,
          },
        });
      }
    }

    // Optional historical stay booking row
    if (row.checkInDate && row.checkOutDate) {
      const checkIn = new Date(row.checkInDate);
      const checkOut = new Date(row.checkOutDate);
      if (!Number.isNaN(checkIn.getTime()) && !Number.isNaN(checkOut.getTime()) && checkOut > checkIn) {
        const nights = Math.max(
          1,
          Math.round((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24))
        );
        const channelRaw = (row.bookingChannel || "BOOKING_COM").trim().toUpperCase();
        const channel = validChannels.has(channelRaw) ? channelRaw : "OTHER_OTA";
        const isOta = ["BOOKING_COM", "AIRBNB", "LEKKESLAAP", "EXPEDIA", "OTHER_OTA"].includes(
          channel
        );
        const ref =
          row.bookingReference?.trim() ||
          `IMP-${Date.now().toString().slice(-6)}-${i + 1}`;
        const value = Number(row.bookingValueZar || 0) || nights * 1850;

        await prisma.booking.create({
          data: {
            organizationId,
            guestId,
            bookingReference: ref,
            checkInDate: checkIn,
            checkOutDate: checkOut,
            nights,
            accommodationType: row.accommodationType?.trim() || "Standard Room",
            bookingChannel: channel as never,
            totalValueZar: value,
            otaCommissionPct: isOta ? 15 : 0,
            status: checkOut < new Date() ? "CHECKED_OUT" : "CONFIRMED",
            attributionType: "UNATTRIBUTED",
          },
        });
        await recalculateGuestMetrics(organizationId, guestId);
        summary.bookingsCreated++;
      }
    }
  }

  await logAudit({
    organizationId,
    actorUserId: actor.id,
    actorEmail: actor.email,
    actorRole: actor.role,
    action: "GUESTS_IMPORTED",
    entityType: "Guest",
    details: { ...summary },
  });

  return summary;
}
