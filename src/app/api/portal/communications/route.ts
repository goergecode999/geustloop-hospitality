import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import { logInboundCommunication, sendGuestCommunication } from "@/lib/communications";
import { evaluateSegmentGuests, SegmentRules } from "@/lib/segments";
import { logAudit } from "@/lib/audit";

const commsPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("SEND_DIRECT"),
    guestId: z.string().min(1),
    channel: z.enum(["EMAIL", "WHATSAPP"]),
    subject: z.string().optional(),
    body: z.string().min(2),
    isMarketing: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("LOG_INBOUND"),
    guestId: z.string().min(1),
    channel: z.enum(["EMAIL", "WHATSAPP"]),
    body: z.string().min(2),
    subject: z.string().optional(),
  }),
  z.object({
    action: z.literal("CREATE_TEMPLATE"),
    name: z.string().min(2),
    channel: z.enum(["EMAIL", "WHATSAPP"]),
    category: z
      .enum([
        "POST_STAY",
        "FOLLOW_UP_30",
        "RETURNING_90",
        "REENGAGEMENT_180",
        "FEEDBACK_REQUEST",
        "ENQUIRY_RESPONSE",
        "LOYALTY_OFFER",
        "BOOKING_CONFIRMATION",
        "GENERAL",
      ])
      .default("GENERAL"),
    subject: z.string().optional(),
    body: z.string().min(2),
  }),
  z.object({
    action: z.literal("CREATE_AND_LAUNCH_CAMPAIGN"),
    name: z.string().min(2),
    channel: z.enum(["EMAIL", "WHATSAPP"]),
    segmentId: z.string().optional(),
    guestIds: z.array(z.string()).optional(),
    subject: z.string().optional(),
    body: z.string().min(2),
    scheduledAt: z.string().optional(),
    sendNow: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("TOGGLE_CAMPAIGN_PAUSE"),
    campaignId: z.string().min(1),
    pause: z.boolean(),
  }),
  z.object({
    action: z.literal("CREATE_TASK"),
    title: z.string().min(2),
    description: z.string().optional(),
    guestId: z.string().optional(),
    assignedToId: z.string().optional(),
    priority: z.enum(["LOW", "MEDIUM", "HIGH", "URGENT"]).default("MEDIUM"),
    dueDate: z.string().optional(),
  }),
  z.object({
    action: z.literal("UPDATE_TASK_STATUS"),
    taskId: z.string().min(1),
    status: z.enum(["TODO", "IN_PROGRESS", "COMPLETED", "CANCELLED"]),
  }),
  z.object({
    action: z.literal("MARK_NOTIFICATION_READ"),
    notificationId: z.string().min(1),
  }),
]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "communications:read",
      searchParams.get("organizationId")
    );

    const [templates, campaigns, logs, tasks, notifications, guests, segments] =
      await Promise.all([
        prisma.messageTemplate.findMany({
          where: { organizationId, isActive: true },
          orderBy: [{ channel: "asc" }, { name: "asc" }],
        }),
        prisma.campaign.findMany({
          where: { organizationId },
          include: {
            segment: { select: { id: true, name: true } },
            _count: { select: { communicationLogs: true } },
          },
          orderBy: { createdAt: "desc" },
        }),
        prisma.communicationLog.findMany({
          where: { organizationId },
          include: {
            guest: { select: { id: true, fullName: true, email: true, phone: true, marketingConsentStatus: true } },
            campaign: { select: { id: true, name: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        prisma.staffTask.findMany({
          where: { organizationId },
          include: {
            guest: { select: { id: true, fullName: true } },
            assignedTo: { select: { id: true, fullName: true } },
          },
          orderBy: [{ status: "asc" }, { dueDate: "asc" }],
          take: 50,
        }),
        prisma.notification.findMany({
          where: { organizationId },
          orderBy: { createdAt: "desc" },
          take: 30,
        }),
        prisma.guest.findMany({
          where: { organizationId, isArchived: false, mergedIntoGuestId: null, anonymisedAt: null },
          select: {
            id: true,
            fullName: true,
            email: true,
            phone: true,
            marketingConsentStatus: true,
            preferredRoomType: true,
            lastCheckoutDate: true,
          },
          orderBy: { fullName: "asc" },
        }),
        prisma.segment.findMany({
          where: { organizationId },
          orderBy: [{ type: "asc" }, { name: "asc" }],
        }),
      ]);

    return Response.json({
      whatsappApiConfigured: Boolean(
        process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
      ),
      smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
      templates,
      campaigns,
      logs,
      tasks,
      notifications,
      guests,
      segments,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "communications:send",
      searchParams.get("organizationId")
    );
    const body = commsPostSchema.parse(await request.json());

    if (body.action === "SEND_DIRECT") {
      const result = await sendGuestCommunication({
        organizationId,
        guestId: body.guestId,
        channel: body.channel,
        subject: body.subject,
        body: body.body,
        sentById: user.id,
        isMarketing: body.isMarketing,
      });

      await logAudit({
        organizationId,
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "DIRECT_MESSAGE_SENT",
        entityType: "CommunicationLog",
        entityId: result.logId,
        details: { channel: body.channel, status: result.status, blocked: result.blocked },
      });

      return Response.json({ result });
    }

    if (body.action === "LOG_INBOUND") {
      const log = await logInboundCommunication({
        organizationId,
        guestId: body.guestId,
        channel: body.channel,
        subject: body.subject,
        body: body.body,
      });
      return Response.json({ log }, { status: 201 });
    }

    if (body.action === "CREATE_TEMPLATE") {
      const template = await prisma.messageTemplate.create({
        data: {
          organizationId,
          name: body.name,
          channel: body.channel,
          category: body.category,
          subject: body.subject || null,
          body: body.body,
        },
      });
      return Response.json({ template }, { status: 201 });
    }

    if (body.action === "CREATE_AND_LAUNCH_CAMPAIGN") {
      let targetGuestIds: string[] = body.guestIds ?? [];
      if (body.segmentId && targetGuestIds.length === 0) {
        const seg = await prisma.segment.findFirst({
          where: { id: body.segmentId, organizationId },
        });
        if (seg) {
          const matched = await evaluateSegmentGuests(
            organizationId,
            (seg.rules ?? {}) as SegmentRules,
            seg.type === "SYSTEM" ? seg.slug : undefined
          );
          targetGuestIds = matched.map((g) => g.id);
        }
      }

      const isFutureScheduled =
        !body.sendNow && body.scheduledAt && new Date(body.scheduledAt) > new Date();

      const campaign = await prisma.campaign.create({
        data: {
          organizationId,
          segmentId: body.segmentId ?? null,
          name: body.name,
          channel: body.channel,
          subject: body.subject || null,
          body: body.body,
          status: isFutureScheduled ? "SCHEDULED" : "SENDING",
          scheduledAt: body.scheduledAt ? new Date(body.scheduledAt) : new Date(),
          startedAt: isFutureScheduled ? null : new Date(),
          totalRecipients: targetGuestIds.length,
          createdById: user.id,
        },
      });

      let sentCount = 0;
      let deliveredCount = 0;
      let blockedCount = 0;
      let failedCount = 0;
      const clickToChatLinks: { guestId: string; url: string | null }[] = [];

      if (!isFutureScheduled) {
        for (const gid of targetGuestIds) {
          const res = await sendGuestCommunication({
            organizationId,
            guestId: gid,
            channel: body.channel,
            subject: body.subject,
            body: body.body,
            campaignId: campaign.id,
            sentById: user.id,
            isMarketing: true,
          });
          if (res.blocked) {
            if (res.status === "FAILED") failedCount++;
            else blockedCount++;
          } else {
            sentCount++;
            if (res.status === "DELIVERED" || res.status === "SENT" || res.status === "PREPARED_MANUAL") {
              deliveredCount++;
            }
            if (res.clickToChatUrl) {
              clickToChatLinks.push({ guestId: gid, url: res.clickToChatUrl });
            }
          }
        }

        await prisma.campaign.update({
          where: { id: campaign.id },
          data: {
            status: "COMPLETED",
            completedAt: new Date(),
            sentCount,
            deliveredCount,
            failedCount: failedCount + blockedCount,
          },
        });
      }

      await logAudit({
        organizationId,
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "CAMPAIGN_LAUNCHED",
        entityType: "Campaign",
        entityId: campaign.id,
        details: {
          name: campaign.name,
          totalRecipients: targetGuestIds.length,
          sentCount,
          blockedCount,
        },
      });

      const updatedCampaign = await prisma.campaign.findUnique({ where: { id: campaign.id } });
      return Response.json(
        {
          campaign: updatedCampaign,
          summary: { totalRecipients: targetGuestIds.length, sentCount, blockedCount, clickToChatLinks },
        },
        { status: 201 }
      );
    }

    if (body.action === "TOGGLE_CAMPAIGN_PAUSE") {
      const campaign = await prisma.campaign.update({
        where: { id: body.campaignId, organizationId },
        data: { status: body.pause ? "PAUSED" : "SCHEDULED" },
      });
      return Response.json({ campaign });
    }

    if (body.action === "CREATE_TASK") {
      const task = await prisma.staffTask.create({
        data: {
          organizationId,
          title: body.title,
          description: body.description || null,
          guestId: body.guestId || null,
          assignedToId: body.assignedToId || user.id,
          createdById: user.id,
          priority: body.priority,
          dueDate: body.dueDate ? new Date(body.dueDate) : null,
        },
        include: {
          guest: { select: { id: true, fullName: true } },
          assignedTo: { select: { id: true, fullName: true } },
        },
      });
      return Response.json({ task }, { status: 201 });
    }

    if (body.action === "UPDATE_TASK_STATUS") {
      const task = await prisma.staffTask.update({
        where: { id: body.taskId, organizationId },
        data: {
          status: body.status,
          completedAt: body.status === "COMPLETED" ? new Date() : null,
        },
      });
      return Response.json({ task });
    }

    const notification = await prisma.notification.update({
      where: { id: body.notificationId, organizationId },
      data: { isRead: true },
    });
    return Response.json({ notification });
  } catch (err) {
    return handleApiError(err);
  }
}
