import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { computeGuesthouseAnalytics } from "@/lib/analytics";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin("admin:read");
    const { id } = await context.params;

    const org = await prisma.organization.findUnique({
      where: { id },
      include: {
        users: {
          select: { id: true, fullName: true, email: true, role: true, isActive: true, lastLoginAt: true },
        },
        subscription: { include: { plan: true, invoices: { orderBy: { issueDate: "desc" }, take: 10 } } },
        _count: {
          select: {
            guests: true,
            bookings: true,
            campaigns: true,
            workflows: true,
            bookingEnquiries: true,
            communicationLogs: true,
          },
        },
      },
    });

    if (!org) {
      return Response.json({ error: "Client organization not found" }, { status: 404 });
    }

    const performance = await computeGuesthouseAnalytics(id, { period: "annual" });

    return Response.json({ client: org, performance });
  } catch (err) {
    return handleApiError(err);
  }
}

const updateClientSchema = z.object({
  status: z.enum(["ONBOARDING", "ACTIVE", "SUSPENDED", "CANCELLED"]).optional(),
  outboundMarketingPaused: z.boolean().optional(),
  planCode: z.enum(["STARTER", "GROWTH", "PREMIUM"]).optional(),
  customMonthlyFeeZar: z.coerce.number().min(0).nullable().optional(),
  paymentStatus: z.enum(["PAID", "PENDING", "OVERDUE"]).optional(),
  contractStartDate: z.string().optional(),
  contractRenewalDate: z.string().optional(),
  onboardingChecklist: z.record(z.boolean()).optional(),
  dpaAccepted: z.boolean().optional(),
});

export async function PATCH(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const admin = await requireAdmin("admin:write");
    const { id } = await context.params;
    const body = updateClientSchema.parse(await request.json());

    const existing = await prisma.organization.findUnique({
      where: { id },
      include: { subscription: true },
    });
    if (!existing) {
      return Response.json({ error: "Client not found" }, { status: 404 });
    }

    const updatedOrg = await prisma.organization.update({
      where: { id },
      data: {
        status: body.status ?? undefined,
        outboundMarketingPaused: body.outboundMarketingPaused ?? undefined,
        onboardingChecklist: body.onboardingChecklist ?? undefined,
        dpaAcceptedAt: body.dpaAccepted ? new Date() : undefined,
        dpaAcceptedBy: body.dpaAccepted ? admin.email : undefined,
      },
      include: {
        subscription: { include: { plan: true } },
      },
    });

    if (existing.subscription && (body.planCode || body.customMonthlyFeeZar !== undefined || body.paymentStatus || body.contractStartDate || body.contractRenewalDate)) {
      let planId = existing.subscription.planId;
      if (body.planCode) {
        const plan = await prisma.subscriptionPlan.findUnique({ where: { code: body.planCode } });
        if (plan) planId = plan.id;
      }

      await prisma.clientSubscription.update({
        where: { organizationId: id },
        data: {
          planId,
          customMonthlyFeeZar: body.customMonthlyFeeZar,
          paymentStatus: body.paymentStatus ?? undefined,
          contractStartDate: body.contractStartDate ? new Date(body.contractStartDate) : undefined,
          contractRenewalDate: body.contractRenewalDate
            ? new Date(body.contractRenewalDate)
            : undefined,
        },
      });
    }

    await logAudit({
      organizationId: id,
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: "CLIENT_UPDATED",
      entityType: "Organization",
      entityId: id,
      details: { ...body },
    });

    const refreshed = await prisma.organization.findUnique({
      where: { id },
      include: { subscription: { include: { plan: true } } },
    });

    return Response.json({ client: refreshed });
  } catch (err) {
    return handleApiError(err);
  }
}
