import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const createFeedbackSchema = z.object({
  guestId: z.string().min(1),
  bookingId: z.string().optional().nullable(),
  rating: z.coerce.number().int().min(1).max(5),
  npsScore: z.coerce.number().int().min(0).max(10).optional().nullable(),
  title: z.string().optional(),
  comment: z.string().min(2),
  categoryTags: z.array(z.string()).default([]),
});

const patchFeedbackSchema = z.object({
  feedbackId: z.string().min(1),
  followUpStatus: z.enum(["PENDING", "IN_PROGRESS", "RESOLVED"]),
  managementNotes: z.string().optional(),
  assignedToId: z.string().optional().nullable(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "feedback:manage",
      searchParams.get("organizationId")
    );

    const [feedbacks, guests] = await Promise.all([
      prisma.guestFeedback.findMany({
        where: { organizationId },
        include: {
          guest: { select: { id: true, fullName: true, email: true, phone: true } },
          booking: { select: { id: true, bookingReference: true, accommodationType: true, checkOutDate: true } },
          assignedTo: { select: { id: true, fullName: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.guest.findMany({
        where: { organizationId, isArchived: false, mergedIntoGuestId: null },
        select: { id: true, fullName: true, email: true },
        orderBy: { fullName: "asc" },
      }),
    ]);

    const avgRating =
      feedbacks.length > 0
        ? Number((feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length).toFixed(2))
        : 0;
    const complaintsCount = feedbacks.filter((f) => f.isComplaint).length;
    const openComplaints = feedbacks.filter(
      (f) => f.isComplaint && f.followUpStatus !== "RESOLVED"
    ).length;

    return Response.json({
      feedbacks,
      guests,
      summary: {
        total: feedbacks.length,
        avgRating,
        positive: feedbacks.filter((f) => f.sentiment === "POSITIVE").length,
        neutral: feedbacks.filter((f) => f.sentiment === "NEUTRAL").length,
        negative: feedbacks.filter((f) => f.sentiment === "NEGATIVE").length,
        complaintsCount,
        openComplaints,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "feedback:manage",
      searchParams.get("organizationId")
    );
    const body = createFeedbackSchema.parse(await request.json());

    const sentiment =
      body.rating >= 4 ? "POSITIVE" : body.rating === 3 ? "NEUTRAL" : "NEGATIVE";
    const isComplaint = body.rating <= 3;

    const manager = await prisma.user.findFirst({
      where: {
        organizationId,
        isActive: true,
        role: { in: ["OWNER", "GENERAL_MANAGER", "CRM_MANAGER"] },
      },
    });

    const feedback = await prisma.guestFeedback.create({
      data: {
        organizationId,
        guestId: body.guestId,
        bookingId: body.bookingId || null,
        rating: body.rating,
        npsScore: body.npsScore ?? null,
        title: body.title || null,
        comment: body.comment,
        categoryTags: body.categoryTags,
        sentiment,
        isComplaint,
        followUpStatus: isComplaint ? "PENDING" : "RESOLVED",
        assignedToId: isComplaint ? manager?.id ?? user.id : null,
      },
      include: { guest: { select: { id: true, fullName: true } } },
    });

    // Workflow 5: Automatically notify management & create urgent task for negative experiences!
    if (isComplaint) {
      await prisma.notification.create({
        data: {
          organizationId,
          userId: manager?.id ?? null,
          type: "NEGATIVE_FEEDBACK",
          title: `Guest Complaint Alert (${body.rating}/5) — ${feedback.guest.fullName}`,
          message: body.comment.slice(0, 180),
          link: "/portal/feedback",
        },
      });

      await prisma.staffTask.create({
        data: {
          organizationId,
          guestId: body.guestId,
          title: `Urgent: Follow up negative feedback from ${feedback.guest.fullName}`,
          description: `Guest rated ${body.rating}/5: "${body.comment}"`,
          assignedToId: manager?.id ?? user.id,
          createdById: user.id,
          priority: "URGENT",
          status: "TODO",
          dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });
    }

    await logAudit({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "FEEDBACK_RECORDED",
      entityType: "GuestFeedback",
      entityId: feedback.id,
      details: { rating: body.rating, isComplaint },
    });

    return Response.json({ feedback }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "feedback:manage",
      searchParams.get("organizationId")
    );
    const body = patchFeedbackSchema.parse(await request.json());

    const updated = await prisma.guestFeedback.update({
      where: { id: body.feedbackId, organizationId },
      data: {
        followUpStatus: body.followUpStatus,
        managementNotes: body.managementNotes ?? undefined,
        assignedToId: body.assignedToId ?? undefined,
        resolvedAt: body.followUpStatus === "RESOLVED" ? new Date() : null,
      },
    });

    return Response.json({ feedback: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
