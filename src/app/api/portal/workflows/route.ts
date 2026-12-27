import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import {
  ensureDefaultWorkflowsAndTemplates,
  executeWorkflowRun,
  scanDueCheckoutsAndSchedule,
  scheduleWorkflowExecution,
} from "@/lib/workflows";
import { isGlobalOutboundMarketingStopped, isTenantOutboundStopped } from "@/lib/communications";
import { logAudit } from "@/lib/audit";

const workflowPatchSchema = z.object({
  workflowId: z.string().min(1),
  isActive: z.boolean().optional(),
  delayDays: z.coerce.number().int().min(0).max(730).optional(),
  channel: z.enum(["EMAIL", "WHATSAPP"]).optional(),
  preventDuplicateDays: z.coerce.number().int().min(1).max(365).optional(),
  includeLoyaltyBenefit: z.boolean().optional(),
  loyaltyBenefitText: z.string().nullable().optional(),
  segmentId: z.string().nullable().optional(),
  templateSubject: z.string().optional(),
  templateBody: z.string().optional(),
});

const workflowPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("TRIGGER_FOR_GUEST"),
    workflowId: z.string().min(1),
    guestId: z.string().min(1),
    executeImmediately: z.boolean().default(true),
  }),
  z.object({
    action: z.literal("SCAN_DUE_CHECKOUTS"),
  }),
  z.object({
    action: z.literal("PROCESS_PENDING_RUNS"),
  }),
]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "workflows:read",
      searchParams.get("organizationId")
    );

    await ensureDefaultWorkflowsAndTemplates(organizationId);

    const [workflows, executions, segments, guests, globalKill, tenantKill] =
      await Promise.all([
        prisma.workflow.findMany({
          where: { organizationId },
          include: {
            template: true,
            segment: { select: { id: true, name: true } },
            _count: { select: { executions: true, enquiries: true } },
          },
          orderBy: { slug: "asc" },
        }),
        prisma.workflowExecution.findMany({
          where: { organizationId },
          include: {
            workflow: { select: { id: true, name: true, workflowType: true } },
            guest: { select: { id: true, fullName: true, email: true, marketingConsentStatus: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 60,
        }),
        prisma.segment.findMany({
          where: { organizationId },
          select: { id: true, name: true, type: true },
          orderBy: { name: "asc" },
        }),
        prisma.guest.findMany({
          where: { organizationId, isArchived: false, mergedIntoGuestId: null, anonymisedAt: null },
          select: { id: true, fullName: true, email: true, marketingConsentStatus: true, totalStays: true },
          orderBy: { fullName: "asc" },
        }),
        isGlobalOutboundMarketingStopped(),
        isTenantOutboundStopped(organizationId),
      ]);

    return Response.json({
      workflows,
      executions,
      segments,
      guests,
      emergencyStopStatus: {
        globalStopped: globalKill.stopped,
        tenantStopped: tenantKill.stopped,
        reason: tenantKill.reason || null,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "workflows:manage",
      searchParams.get("organizationId")
    );
    const body = workflowPatchSchema.parse(await request.json());

    const existing = await prisma.workflow.findFirst({
      where: { id: body.workflowId, organizationId },
      include: { template: true },
    });
    if (!existing) {
      return Response.json({ error: "Workflow not found" }, { status: 404 });
    }

    if (existing.template && (body.templateSubject !== undefined || body.templateBody !== undefined)) {
      await prisma.messageTemplate.update({
        where: { id: existing.template.id },
        data: {
          subject: body.templateSubject ?? undefined,
          body: body.templateBody ?? undefined,
        },
      });
    }

    const updated = await prisma.workflow.update({
      where: { id: existing.id },
      data: {
        isActive: body.isActive ?? undefined,
        delayDays: body.delayDays ?? undefined,
        channel: body.channel ?? undefined,
        preventDuplicateDays: body.preventDuplicateDays ?? undefined,
        includeLoyaltyBenefit: body.includeLoyaltyBenefit ?? undefined,
        loyaltyBenefitText: body.loyaltyBenefitText ?? undefined,
        segmentId: body.segmentId ?? undefined,
      },
      include: { template: true, segment: true },
    });

    await logAudit({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "WORKFLOW_UPDATED",
      entityType: "Workflow",
      entityId: updated.id,
      details: { name: updated.name, isActive: updated.isActive, delayDays: updated.delayDays },
    });

    return Response.json({ workflow: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "workflows:manage",
      searchParams.get("organizationId")
    );
    const body = workflowPostSchema.parse(await request.json());

    if (body.action === "TRIGGER_FOR_GUEST") {
      const execution = await scheduleWorkflowExecution({
        organizationId,
        workflowId: body.workflowId,
        guestId: body.guestId,
        scheduledFor: body.executeImmediately ? new Date() : undefined,
      });

      const finalExec = body.executeImmediately
        ? await executeWorkflowRun(execution.id)
        : execution;

      await logAudit({
        organizationId,
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "WORKFLOW_TRIGGERED",
        entityType: "WorkflowExecution",
        entityId: finalExec.id,
        details: { workflowId: body.workflowId, guestId: body.guestId, status: finalExec.status },
      });

      return Response.json({ execution: finalExec }, { status: 201 });
    }

    if (body.action === "SCAN_DUE_CHECKOUTS") {
      const scheduled = await scanDueCheckoutsAndSchedule(organizationId);
      return Response.json({ scheduled });
    }

    // Execute any currently due scheduled workflow runs for this tenant
    const due = await prisma.workflowExecution.findMany({
      where: {
        organizationId,
        status: "SCHEDULED",
        scheduledFor: { lte: new Date() },
      },
      take: 25,
    });
    const results = [];
    for (const d of due) {
      results.push(await executeWorkflowRun(d.id));
    }
    return Response.json({ processed: results.length, executions: results });
  } catch (err) {
    return handleApiError(err);
  }
}
