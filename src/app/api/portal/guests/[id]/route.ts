import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { getRequestIp, handleApiError, requireTenantContext } from "@/lib/auth";
import { normalisePhone } from "@/lib/format";
import { deleteOrAnonymiseGuestPopia, recalculateGuestMetrics } from "@/lib/crm";
import { logAudit } from "@/lib/audit";

const updateGuestSchema = z.object({
  fullName: z.string().min(2).optional(),
  email: z.string().email().nullable().optional().or(z.literal("")),
  phone: z.string().nullable().optional(),
  country: z.string().nullable().optional(),
  preferredRoomType: z.string().nullable().optional(),
  dietaryRequirements: z.string().nullable().optional(),
  specialRequests: z.string().nullable().optional(),
  travellerType: z
    .enum(["BUSINESS", "HOLIDAY", "FAMILY", "CORPORATE", "COUPLE", "SOLO"])
    .optional(),
  categoryTags: z.array(z.string()).optional(),
  isVip: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  marketingConsentStatus: z.enum(["OPTED_IN", "OPTED_OUT", "UNKNOWN"]).optional(),
  marketingConsentMethod: z.string().optional(),
  notes: z.string().nullable().optional(),
  addBooking: z
    .object({
      bookingReference: z.string().min(2),
      checkInDate: z.string(),
      checkOutDate: z.string(),
      accommodationType: z.string().min(1),
      bookingChannel: z.string(),
      totalValueZar: z.coerce.number().min(0),
      attributionType: z
        .enum(["GENERATED_BY_GUESTLOOP", "INFLUENCED_BY_GUESTLOOP", "UNATTRIBUTED"])
        .default("UNATTRIBUTED"),
    })
    .optional(),
});

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "guests:read",
      searchParams.get("organizationId")
    );
    const { id } = await context.params;

    const guest = await prisma.guest.findFirst({
      where: { id, organizationId },
      include: {
        bookings: { orderBy: { checkInDate: "desc" } },
        consentRecords: { orderBy: { recordedAt: "desc" } },
        guestNotes: { orderBy: [{ isPinned: "desc" }, { createdAt: "desc" }] },
        communicationLogs: { orderBy: { createdAt: "desc" }, take: 40 },
        bookingEnquiries: { orderBy: { createdAt: "desc" } },
        guestFeedbacks: { orderBy: { createdAt: "desc" } },
        loyaltyTransactions: { include: { reward: true }, orderBy: { createdAt: "desc" } },
        staffTasks: { orderBy: { createdAt: "desc" }, take: 15 },
      },
    });

    if (!guest) {
      return Response.json({ error: "Guest not found" }, { status: 404 });
    }

    return Response.json({ guest });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "guests:write",
      searchParams.get("organizationId")
    );
    const { id } = await context.params;
    const body = updateGuestSchema.parse(await request.json());

    const existing = await prisma.guest.findFirst({ where: { id, organizationId } });
    if (!existing) {
      return Response.json({ error: "Guest not found" }, { status: 404 });
    }

    const email =
      body.email === "" ? null : body.email !== undefined ? body.email?.toLowerCase() : undefined;
    const phone = body.phone !== undefined ? body.phone : undefined;
    const normalisedPhone = phone !== undefined ? normalisePhone(phone) : undefined;

    const updated = await prisma.guest.update({
      where: { id, organizationId },
      data: {
        fullName: body.fullName?.trim() ?? undefined,
        email,
        phone,
        normalisedPhone,
        country: body.country ?? undefined,
        preferredRoomType: body.preferredRoomType ?? undefined,
        dietaryRequirements: body.dietaryRequirements ?? undefined,
        specialRequests: body.specialRequests ?? undefined,
        travellerType: body.travellerType ?? undefined,
        categoryTags: body.categoryTags ?? undefined,
        isVip: body.isVip ?? undefined,
        isArchived: body.isArchived ?? undefined,
        archivedAt: body.isArchived !== undefined ? (body.isArchived ? new Date() : null) : undefined,
        notes: body.notes ?? undefined,
        marketingConsentStatus: body.marketingConsentStatus ?? undefined,
        marketingConsentDate:
          body.marketingConsentStatus && body.marketingConsentStatus !== existing.marketingConsentStatus
            ? new Date()
            : undefined,
        marketingConsentMethod: body.marketingConsentMethod ?? undefined,
      },
    });

    if (
      body.marketingConsentStatus &&
      body.marketingConsentStatus !== existing.marketingConsentStatus
    ) {
      await prisma.consentRecord.create({
        data: {
          organizationId,
          guestId: id,
          channel: "ALL",
          status: body.marketingConsentStatus,
          legalBasis:
            body.marketingConsentStatus === "OPTED_IN"
              ? "EXPLICIT_CONSENT"
              : body.marketingConsentStatus === "OPTED_OUT"
              ? "WITHDRAWN"
              : "UNVERIFIED",
          source: body.marketingConsentMethod || "Guest profile update",
          recordedByUserId: user.id,
          ipAddress: getRequestIp(request),
        },
      });
    }

    if (body.addBooking) {
      const checkIn = new Date(body.addBooking.checkInDate);
      const checkOut = new Date(body.addBooking.checkOutDate);
      const nights = Math.max(
        1,
        Math.round((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24))
      );
      const isOta = ["BOOKING_COM", "AIRBNB", "LEKKESLAAP", "EXPEDIA", "OTHER_OTA"].includes(
        body.addBooking.bookingChannel
      );
      const booking = await prisma.booking.create({
        data: {
          organizationId,
          guestId: id,
          bookingReference: body.addBooking.bookingReference,
          checkInDate: checkIn,
          checkOutDate: checkOut,
          nights,
          accommodationType: body.addBooking.accommodationType,
          bookingChannel: body.addBooking.bookingChannel as never,
          totalValueZar: body.addBooking.totalValueZar,
          otaCommissionPct: isOta ? 15 : 0,
          status: checkOut < new Date() ? "CHECKED_OUT" : "CONFIRMED",
          attributionType: body.addBooking.attributionType,
        },
      });
      await recalculateGuestMetrics(organizationId, id, {
        id: booking.id,
        totalValueZar: Number(booking.totalValueZar),
        bookingReference: booking.bookingReference,
      });
    }

    await logAudit({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "GUEST_UPDATED",
      entityType: "Guest",
      entityId: id,
      details: { consentChanged: body.marketingConsentStatus },
      ipAddress: getRequestIp(request),
    });

    return Response.json({ guest: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function DELETE(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "guests:delete",
      searchParams.get("organizationId")
    );
    const { id } = await context.params;
    const mode = searchParams.get("mode") === "hard" ? "HARD_DELETE" : "ANONYMISE";

    await deleteOrAnonymiseGuestPopia(organizationId, id, mode, user);

    return Response.json({
      ok: true,
      message:
        mode === "HARD_DELETE"
          ? "Guest record permanently deleted per POPIA erasure request."
          : "Guest personal information anonymised while preserving aggregate booking statistics.",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
