import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { isRedisQueueEnabled } from "@/lib/queue";

const systemPatchSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("TOGGLE_GLOBAL_KILL_SWITCH"),
    enabled: z.boolean(),
    reason: z.string().optional(),
  }),
  z.object({
    action: z.literal("RESOLVE_ERROR"),
    errorId: z.string().min(1),
  }),
  z.object({
    action: z.literal("UPDATE_CONSULTATION_STATUS"),
    consultationId: z.string().min(1),
    status: z.enum(["NEW", "CONTACTED", "DEMO_SCHEDULED", "CONVERTED", "CLOSED"]),
  }),
]);

export async function GET() {
  try {
    await requireAdmin("admin:system");

    const [
      settings,
      errorLogs,
      auditLogs,
      consultations,
      orgCount,
      userCount,
      guestCount,
      bookingCount,
      commCount,
      workflowCount,
    ] = await Promise.all([
      prisma.platformSetting.findMany(),
      prisma.systemErrorLog.findMany({ orderBy: { createdAt: "desc" }, take: 50 }),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 80 }),
      prisma.consultationRequest.findMany({ orderBy: { createdAt: "desc" }, take: 30 }),
      prisma.organization.count(),
      prisma.user.count(),
      prisma.guest.count(),
      prisma.booking.count(),
      prisma.communicationLog.count(),
      prisma.workflow.count(),
    ]);

    const killSwitch = settings.find((s) => s.key === "GLOBAL_EMERGENCY_MARKETING_STOP");

    return Response.json({
      health: {
        status: "healthy",
        nodeVersion: process.version,
        uptimeSeconds: Math.round(process.uptime()),
        queueMode: isRedisQueueEnabled() ? "BULLMQ_REDIS" : "POSTGRES_DURABLE_FALLBACK",
        integrations: {
          smtpConfigured: Boolean(process.env.SMTP_HOST && process.env.SMTP_USER),
          whatsappCloudApiConfigured: Boolean(
            process.env.WHATSAPP_ACCESS_TOKEN && process.env.WHATSAPP_PHONE_NUMBER_ID
          ),
          aiApiConfigured: Boolean(process.env.AI_API_KEY),
          redisConfigured: isRedisQueueEnabled(),
        },
        counts: {
          orgCount,
          userCount,
          guestCount,
          bookingCount,
          commCount,
          workflowCount,
          unresolvedErrors: errorLogs.filter((e) => !e.resolved).length,
        },
      },
      killSwitch: killSwitch?.value ?? { enabled: false, reason: "" },
      errorLogs,
      auditLogs,
      consultations,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const admin = await requireAdmin("admin:kill_switch");
    const body = systemPatchSchema.parse(await request.json());

    if (body.action === "TOGGLE_GLOBAL_KILL_SWITCH") {
      const value = {
        enabled: body.enabled,
        reason: body.reason || (body.enabled ? "Emergency pause triggered by administrator" : ""),
        updatedBy: admin.email,
        updatedAt: new Date().toISOString(),
      };

      const setting = await prisma.platformSetting.upsert({
        where: { key: "GLOBAL_EMERGENCY_MARKETING_STOP" },
        update: { value },
        create: {
          key: "GLOBAL_EMERGENCY_MARKETING_STOP",
          value,
          description:
            "Global emergency kill switch that immediately blocks all outbound marketing communications across all tenants.",
        },
      });

      await logAudit({
        actorUserId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.role,
        action: "GLOBAL_KILL_SWITCH_TOGGLED",
        entityType: "PlatformSetting",
        entityId: setting.id,
        details: value,
      });

      return Response.json({ killSwitch: setting.value });
    }

    if (body.action === "RESOLVE_ERROR") {
      const err = await prisma.systemErrorLog.update({
        where: { id: body.errorId },
        data: { resolved: true },
      });
      return Response.json({ errorLog: err });
    }

    const consultation = await prisma.consultationRequest.update({
      where: { id: body.consultationId },
      data: { status: body.status },
    });
    return Response.json({ consultation });
  } catch (err) {
    return handleApiError(err);
  }
}
