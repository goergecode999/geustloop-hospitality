import { prisma } from "@/lib/prisma";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import { computeGuesthouseAnalytics } from "@/lib/analytics";
import { isGlobalOutboundMarketingStopped } from "@/lib/communications";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId, user } = await requireTenantContext(
      "portal:dashboard",
      searchParams.get("organizationId")
    );

    const [analytics, recentEnquiries, recentComms, openTasks, notifications, workflows, globalKill] =
      await Promise.all([
        computeGuesthouseAnalytics(organizationId, { period: "annual" }),
        prisma.bookingEnquiry.findMany({
          where: { organizationId },
          include: {
            guest: { select: { id: true, fullName: true, email: true } },
            assignedTo: { select: { id: true, fullName: true } },
          },
          orderBy: { createdAt: "desc" },
          take: 6,
        }),
        prisma.communicationLog.findMany({
          where: { organizationId },
          include: { guest: { select: { id: true, fullName: true } } },
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
        prisma.staffTask.findMany({
          where: { organizationId, status: { in: ["TODO", "IN_PROGRESS"] } },
          include: {
            guest: { select: { id: true, fullName: true } },
            assignedTo: { select: { id: true, fullName: true } },
          },
          orderBy: { dueDate: "asc" },
          take: 6,
        }),
        prisma.notification.findMany({
          where: { organizationId },
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
        prisma.workflow.findMany({
          where: { organizationId },
          include: { _count: { select: { executions: true } } },
          orderBy: { slug: "asc" },
        }),
        isGlobalOutboundMarketingStopped(),
      ]);

    return Response.json({
      user: {
        id: user.id,
        fullName: user.fullName,
        email: user.email,
        role: user.role,
      },
      organization: user.organization,
      globalKillSwitch: globalKill.stopped,
      analytics,
      recentEnquiries,
      recentComms,
      openTasks,
      notifications,
      workflows,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
