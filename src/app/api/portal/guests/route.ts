import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { Prisma, ConsentStatus, TravellerType, BookingChannel } from "@prisma/client";
import { getRequestIp, handleApiError, requireTenantContext } from "@/lib/auth";
import { normalisePhone, calculateNights } from "@/lib/format";
import { findDuplicateGuests, recalculateGuestMetrics } from "@/lib/crm";
import { logAudit } from "@/lib/audit";

const createGuestSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email().optional().or(z.literal("")),
  phone: z.string().optional(),
  country: z.string().optional(),
  preferredRoomType: z.string().optional(),
  dietaryRequirements: z.string().optional(),
  specialRequests: z.string().optional(),
  travellerType: z
    .enum(["BUSINESS", "HOLIDAY", "FAMILY", "CORPORATE", "COUPLE", "SOLO"])
    .default("HOLIDAY"),
  categoryTags: z.array(z.string()).optional(),
  isVip: z.boolean().optional(),
  marketingConsentStatus: z.enum(["OPTED_IN", "OPTED_OUT", "UNKNOWN"]).default("UNKNOWN"),
  marketingConsentMethod: z.string().optional(),
  communicationPreferences: z
    .object({
      email: z.boolean(),
      whatsapp: z.boolean(),
      phone: z.boolean(),
    })
    .optional(),
  notes: z.string().optional(),
  initialBooking: z
    .object({
      bookingReference: z.string().min(2),
      checkInDate: z.string(),
      checkOutDate: z.string(),
      accommodationType: z.string().min(1),
      bookingChannel: z
        .enum([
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
        ])
        .default("DIRECT_PHONE"),
      totalValueZar: z.coerce.number().min(0),
      adults: z.coerce.number().int().min(1).default(2),
      children: z.coerce.number().int().min(0).default(0),
    })
    .optional(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "guests:read",
      searchParams.get("organizationId")
    );

    const search = searchParams.get("search")?.trim() || "";
    const consent = searchParams.get("consent") as ConsentStatus | null;
    const travellerType = searchParams.get("travellerType") as TravellerType | null;
    const archived = searchParams.get("archived") === "true";
    const vipOnly = searchParams.get("vip") === "true";

    const where: Prisma.GuestWhereInput = {
      organizationId,
      isArchived: archived,
      mergedIntoGuestId: null,
      anonymisedAt: null,
    };

    if (consent) where.marketingConsentStatus = consent;
    if (travellerType) where.travellerType = travellerType;
    if (vipOnly) where.isVip = true;
    if (search) {
      where.OR = [
        { fullName: { contains: search, mode: "insensitive" } },
        { email: { contains: search, mode: "insensitive" } },
        { phone: { contains: search, mode: "insensitive" } },
        { country: { contains: search, mode: "insensitive" } },
        { preferredRoomType: { contains: search, mode: "insensitive" } },
      ];
    }

    const guests = await prisma.guest.findMany({
      where,
      include: {
        bookings: { orderBy: { checkInDate: "desc" }, take: 3 },
        _count: { select: { bookings: true, communicationLogs: true, bookingEnquiries: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 250,
    });

    return Response.json({ guests });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "guests:write",
      searchParams.get("organizationId")
    );
    const body = createGuestSchema.parse(await request.json());

    const email = body.email?.trim().toLowerCase() || null;
    const phone = body.phone?.trim() || null;
    const normPhone = normalisePhone(phone);

    if (!email && !phone) {
      return Response.json(
        { error: "Please provide at least an email address or telephone number" },
        { status: 400 }
      );
    }

    const duplicates = await findDuplicateGuests(organizationId, email, phone);

    const guest = await prisma.guest.create({
      data: {
        organizationId,
        fullName: body.fullName.trim(),
        email,
        phone,
        normalisedPhone: normPhone,
        country: body.country?.trim() || "South Africa",
        preferredRoomType: body.preferredRoomType?.trim() || null,
        dietaryRequirements: body.dietaryRequirements?.trim() || null,
        specialRequests: body.specialRequests?.trim() || null,
        travellerType: body.travellerType as TravellerType,
        categoryTags: body.categoryTags ?? [],
        isVip: body.isVip ?? false,
        notes: body.notes?.trim() || null,
        marketingConsentStatus: body.marketingConsentStatus as ConsentStatus,
        marketingConsentDate:
          body.marketingConsentStatus === "OPTED_IN" ? new Date() : null,
        marketingConsentMethod:
          body.marketingConsentStatus !== "UNKNOWN"
            ? body.marketingConsentMethod?.trim() || "Manual entry by staff"
            : null,
        communicationPreferences: body.communicationPreferences ?? {
          email: true,
          whatsapp: true,
          phone: true,
        },
      },
    });

    // Record POPIA consent ledger entry
    await prisma.consentRecord.create({
      data: {
        organizationId,
        guestId: guest.id,
        channel: "ALL",
        status: body.marketingConsentStatus as ConsentStatus,
        legalBasis:
          body.marketingConsentStatus === "OPTED_IN"
            ? "EXPLICIT_CONSENT"
            : body.marketingConsentStatus === "OPTED_OUT"
            ? "WITHDRAWN"
            : "UNVERIFIED",
        source: body.marketingConsentMethod?.trim() || "Manual staff entry",
        recordedByUserId: user.id,
        ipAddress: getRequestIp(request),
      },
    });

    if (body.initialBooking) {
      const checkIn = new Date(body.initialBooking.checkInDate);
      const checkOut = new Date(body.initialBooking.checkOutDate);
      const nights = calculateNights(checkIn, checkOut);
      const isOta = ["BOOKING_COM", "AIRBNB", "LEKKESLAAP", "EXPEDIA", "OTHER_OTA"].includes(
        body.initialBooking.bookingChannel
      );
      const org = await prisma.organization.findUnique({ where: { id: organizationId } });

      await prisma.booking.create({
        data: {
          organizationId,
          guestId: guest.id,
          bookingReference: body.initialBooking.bookingReference.trim(),
          checkInDate: checkIn,
          checkOutDate: checkOut,
          nights,
          accommodationType: body.initialBooking.accommodationType,
          bookingChannel: body.initialBooking.bookingChannel as BookingChannel,
          totalValueZar: body.initialBooking.totalValueZar,
          otaCommissionPct: isOta ? Number(org?.defaultOtaCommissionPct ?? 15) : 0,
          adults: body.initialBooking.adults,
          children: body.initialBooking.children,
          status: checkOut < new Date() ? "CHECKED_OUT" : "CONFIRMED",
          attributionType: "UNATTRIBUTED",
        },
      });

      await recalculateGuestMetrics(organizationId, guest.id);
    }

    await logAudit({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "GUEST_CREATED",
      entityType: "Guest",
      entityId: guest.id,
      details: {
        fullName: guest.fullName,
        consent: guest.marketingConsentStatus,
        duplicatesFound: duplicates.length,
      },
      ipAddress: getRequestIp(request),
    });

    const fresh = await prisma.guest.findUnique({
      where: { id: guest.id },
      include: { bookings: true },
    });

    return Response.json(
      { guest: fresh, duplicateWarning: duplicates.length > 0 ? duplicates : null },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
