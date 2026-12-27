import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { EnquiryStatus, BookingChannel, AttributionType } from "@prisma/client";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import { recalculateGuestMetrics } from "@/lib/crm";
import { logAudit } from "@/lib/audit";
import { scheduleWorkflowExecution } from "@/lib/workflows";

const enquiryPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_ENQUIRY"),
    guestId: z.string().min(1),
    requestedCheckIn: z.string(),
    requestedCheckOut: z.string(),
    numberOfGuests: z.coerce.number().int().min(1).default(2),
    roomPreference: z.string().optional(),
    specialRequests: z.string().optional(),
    quotedPriceZar: z.coerce.number().min(0).optional().nullable(),
    assignedToId: z.string().optional().nullable(),
    attributionType: z
      .enum(["GENERATED_BY_GUESTLOOP", "INFLUENCED_BY_GUESTLOOP", "UNATTRIBUTED"])
      .default("GENERATED_BY_GUESTLOOP"),
    campaignId: z.string().optional().nullable(),
    source: z.string().default("Direct Returning Guest Enquiry"),
  }),
  z.object({
    action: z.literal("IMPORT_BOOKING_CSV"),
    guestId: z.string().min(1),
    bookingReference: z.string().min(2),
    checkInDate: z.string(),
    checkOutDate: z.string(),
    accommodationType: z.string().min(1),
    bookingChannel: z.string().default("DIRECT_PHONE"),
    totalValueZar: z.coerce.number().min(0),
    attributionType: z
      .enum(["GENERATED_BY_GUESTLOOP", "INFLUENCED_BY_GUESTLOOP", "UNATTRIBUTED"])
      .default("UNATTRIBUTED"),
  }),
]);

const enquiryPatchSchema = z.object({
  enquiryId: z.string().min(1),
  status: z
    .enum([
      "NEW_ENQUIRY",
      "CONTACTED",
      "QUOTATION_SENT",
      "AWAITING_CONFIRMATION",
      "BOOKING_CONFIRMED",
      "BOOKING_LOST",
      "CANCELLED",
    ])
    .optional(),
  quotedPriceZar: z.coerce.number().min(0).nullable().optional(),
  assignedToId: z.string().nullable().optional(),
  lostReason: z.string().nullable().optional(),
  confirmDirectBooking: z
    .object({
      bookingReference: z.string().optional(),
      totalValueZar: z.coerce.number().min(1),
      accommodationType: z.string().min(1),
      bookingChannel: z
        .enum([
          "DIRECT_GUESTLOOP",
          "DIRECT_WEBSITE",
          "DIRECT_PHONE",
          "DIRECT_WALKIN",
          "CORPORATE_ACCOUNT",
        ])
        .default("DIRECT_GUESTLOOP"),
    })
    .optional(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "enquiries:read",
      searchParams.get("organizationId")
    );

    const [enquiries, guests, staff, adapters] = await Promise.all([
      prisma.bookingEnquiry.findMany({
        where: { organizationId },
        include: {
          guest: {
            select: { id: true, fullName: true, email: true, phone: true, totalStays: true, isVip: true },
          },
          assignedTo: { select: { id: true, fullName: true } },
          campaign: { select: { id: true, name: true } },
          confirmedBooking: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.guest.findMany({
        where: { organizationId, isArchived: false, mergedIntoGuestId: null, anonymisedAt: null },
        select: { id: true, fullName: true, email: true, phone: true, preferredRoomType: true },
        orderBy: { fullName: "asc" },
      }),
      prisma.user.findMany({
        where: { organizationId, isActive: true },
        select: { id: true, fullName: true, role: true },
        orderBy: { fullName: "asc" },
      }),
      prisma.integrationAdapter.findMany({
        where: { organizationId },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    const statusCounts = {
      NEW_ENQUIRY: 0,
      CONTACTED: 0,
      QUOTATION_SENT: 0,
      AWAITING_CONFIRMATION: 0,
      BOOKING_CONFIRMED: 0,
      BOOKING_LOST: 0,
      CANCELLED: 0,
    };
    for (const e of enquiries) {
      statusCounts[e.status]++;
    }

    return Response.json({ enquiries, statusCounts, guests, staff, adapters });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "enquiries:manage",
      searchParams.get("organizationId")
    );
    const body = enquiryPostSchema.parse(await request.json());

    if (body.action === "IMPORT_BOOKING_CSV") {
      const checkIn = new Date(body.checkInDate);
      const checkOut = new Date(body.checkOutDate);
      const nights = Math.max(
        1,
        Math.round((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24))
      );
      const booking = await prisma.booking.create({
        data: {
          organizationId,
          guestId: body.guestId,
          bookingReference: body.bookingReference,
          checkInDate: checkIn,
          checkOutDate: checkOut,
          nights,
          accommodationType: body.accommodationType,
          bookingChannel: body.bookingChannel as BookingChannel,
          totalValueZar: body.totalValueZar,
          otaCommissionPct: 0,
          status: checkOut < new Date() ? "CHECKED_OUT" : "CONFIRMED",
          attributionType: body.attributionType as AttributionType,
        },
      });
      await recalculateGuestMetrics(organizationId, body.guestId, {
        id: booking.id,
        totalValueZar: Number(booking.totalValueZar),
        bookingReference: booking.bookingReference,
      });
      return Response.json({ booking }, { status: 201 });
    }

    const checkIn = new Date(body.requestedCheckIn);
    const checkOut = new Date(body.requestedCheckOut);
    const nights = Math.max(
      1,
      Math.round((checkOut.getTime() - checkIn.getTime()) / (1000 * 60 * 60 * 24))
    );
    const count = await prisma.bookingEnquiry.count({ where: { organizationId } });
    const enquiryReference = `ENQ-${new Date().getFullYear()}-${String(count + 1001).padStart(4, "0")}`;

    const enquiry = await prisma.bookingEnquiry.create({
      data: {
        organizationId,
        guestId: body.guestId,
        campaignId: body.campaignId ?? null,
        enquiryReference,
        requestedCheckIn: checkIn,
        requestedCheckOut: checkOut,
        nights,
        numberOfGuests: body.numberOfGuests,
        roomPreference: body.roomPreference || null,
        specialRequests: body.specialRequests || null,
        quotedPriceZar: body.quotedPriceZar ?? null,
        assignedToId: body.assignedToId || user.id,
        attributionType: body.attributionType as AttributionType,
        source: body.source,
        status: "NEW_ENQUIRY",
      },
      include: {
        guest: { select: { id: true, fullName: true, email: true } },
        assignedTo: { select: { id: true, fullName: true } },
      },
    });

    await prisma.notification.create({
      data: {
        organizationId,
        userId: enquiry.assignedToId,
        type: "NEW_ENQUIRY",
        title: `Booking Enquiry ${enquiry.enquiryReference}`,
        message: `${enquiry.guest.fullName} requested ${nights} night(s) (${enquiry.roomPreference || "Standard Room"}).`,
        link: "/portal/enquiries",
      },
    });

    await logAudit({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "ENQUIRY_CREATED",
      entityType: "BookingEnquiry",
      entityId: enquiry.id,
      details: { enquiryReference },
    });

    return Response.json({ enquiry }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "enquiries:manage",
      searchParams.get("organizationId")
    );
    const body = enquiryPatchSchema.parse(await request.json());

    const existing = await prisma.bookingEnquiry.findFirst({
      where: { id: body.enquiryId, organizationId },
      include: { guest: true, confirmedBooking: true },
    });
    if (!existing) {
      return Response.json({ error: "Booking enquiry not found" }, { status: 404 });
    }

    let createdBooking = existing.confirmedBooking;

    // IMPORTANT: Only create an actual confirmed Booking record when explicitly confirmed!
    if (body.confirmDirectBooking && !existing.confirmedBooking) {
      const count = await prisma.booking.count({ where: { organizationId } });
      const bookingReference =
        body.confirmDirectBooking.bookingReference?.trim() ||
        `DIR-${new Date().getFullYear()}-${String(count + 1001).padStart(4, "0")}`;

      createdBooking = await prisma.booking.create({
        data: {
          organizationId,
          guestId: existing.guestId,
          enquiryId: existing.id,
          bookingReference,
          checkInDate: existing.requestedCheckIn,
          checkOutDate: existing.requestedCheckOut,
          nights: existing.nights,
          accommodationType: body.confirmDirectBooking.accommodationType,
          bookingChannel: body.confirmDirectBooking.bookingChannel as BookingChannel,
          totalValueZar: body.confirmDirectBooking.totalValueZar,
          otaCommissionPct: 0,
          status: "CONFIRMED",
          attributionType: existing.attributionType,
          attributionCampaignId: existing.campaignId,
        },
      });

      await recalculateGuestMetrics(organizationId, existing.guestId, {
        id: createdBooking.id,
        totalValueZar: Number(createdBooking.totalValueZar),
        bookingReference: createdBooking.bookingReference,
      });

      // Trigger Workflow 1 (Post-Stay Follow-Up) in scheduled state for checkout date + delay
      const wf1 = await prisma.workflow.findFirst({
        where: { organizationId, workflowType: "POST_STAY_FOLLOWUP", isActive: true },
      });
      if (wf1) {
        const scheduledFor = new Date(
          existing.requestedCheckOut.getTime() + wf1.delayDays * 24 * 60 * 60 * 1000
        );
        await scheduleWorkflowExecution({
          organizationId,
          workflowId: wf1.id,
          guestId: existing.guestId,
          bookingId: createdBooking.id,
          scheduledFor,
        });
      }
    }

    const updated = await prisma.bookingEnquiry.update({
      where: { id: existing.id },
      data: {
        status:
          body.confirmDirectBooking
            ? ("BOOKING_CONFIRMED" as EnquiryStatus)
            : (body.status as EnquiryStatus | undefined),
        quotedPriceZar:
          body.confirmDirectBooking?.totalValueZar ?? body.quotedPriceZar ?? undefined,
        assignedToId: body.assignedToId ?? undefined,
        lostReason: body.lostReason ?? undefined,
      },
      include: {
        guest: { select: { id: true, fullName: true, email: true, totalStays: true } },
        assignedTo: { select: { id: true, fullName: true } },
        confirmedBooking: true,
      },
    });

    await logAudit({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: createdBooking && !existing.confirmedBooking ? "ENQUIRY_CONFIRMED_TO_BOOKING" : "ENQUIRY_UPDATED",
      entityType: "BookingEnquiry",
      entityId: updated.id,
      details: {
        status: updated.status,
        bookingReference: createdBooking?.bookingReference,
      },
    });

    return Response.json({ enquiry: updated, booking: createdBooking });
  } catch (err) {
    return handleApiError(err);
  }
}
