import { prisma } from "@/lib/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth";
import { isGlobalOutboundMarketingStopped } from "@/lib/communications";
import { isRedisQueueEnabled } from "@/lib/queue";

export async function GET() {
  try {
    await requireAdmin("admin:read");

    const now = new Date();
    const startOfMonth = new Date(now.getFullYear(), now.getMonth(), 1);

    const [
      organizations,
      subscriptions,
      invoices,
      expenses,
      consultations,
      auditLogs,
      campaignCount,
      totalGuests,
      totalBookings,
      killSwitch,
    ] = await Promise.all([
      prisma.organization.findMany({
        include: {
          subscription: { include: { plan: true } },
          _count: { select: { guests: true, bookings: true, campaigns: true, bookingEnquiries: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.clientSubscription.findMany({ include: { plan: true, organization: true } }),
      prisma.clientInvoice.findMany({ include: { organization: true }, orderBy: { issueDate: "desc" }, take: 20 }),
      prisma.businessExpense.findMany({ orderBy: { expenseDate: "desc" } }),
      prisma.consultationRequest.findMany({ orderBy: { createdAt: "desc" }, take: 10 }),
      prisma.auditLog.findMany({ orderBy: { createdAt: "desc" }, take: 20 }),
      prisma.campaign.count(),
      prisma.guest.count({ where: { isArchived: false, mergedIntoGuestId: null } }),
      prisma.booking.count(),
      isGlobalOutboundMarketingStopped(),
    ]);

    const activeOrganizations = organizations.filter((o) => o.status === "ACTIVE");
    const activeSubs = subscriptions.filter((s) => s.status === "ACTIVE");
    const mrrZar = activeSubs.reduce(
      (sum, s) => sum + Number(s.customMonthlyFeeZar ?? s.plan.monthlyFeeZar),
      0
    );

    const outstandingPaymentsZar = invoices
      .filter((i) => i.status === "SENT" || i.status === "OVERDUE")
      .reduce((sum, i) => sum + Number(i.totalZar), 0);

    const monthlyExpensesZar = expenses
      .filter((e) => e.expenseDate >= startOfMonth)
      .reduce((sum, e) => sum + Number(e.amountZar), 0);

    const totalSubscriptionRevenueZar = invoices
      .filter((i) => i.status === "PAID")
      .reduce((sum, i) => sum + Number(i.totalZar), 0);

    const monthlyProfitEstimateZar = mrrZar - monthlyExpensesZar;
    const totalClientsEver = organizations.length;
    const clientRetentionPct =
      totalClientsEver > 0
        ? Number(((activeOrganizations.length / totalClientsEver) * 100).toFixed(1))
        : 100;

    const clientSummaries = organizations.map((org) => ({
      id: org.id,
      name: org.name,
      slug: org.slug,
      propertyType: org.propertyType,
      city: org.city,
      province: org.province,
      status: org.status,
      outboundMarketingPaused: org.outboundMarketingPaused,
      guestCount: org._count.guests,
      bookingCount: org._count.bookings,
      campaignCount: org._count.campaigns,
      enquiryCount: org._count.bookingEnquiries,
      planName: org.subscription?.plan.name ?? "Unassigned",
      monthlyFeeZar: Number(
        org.subscription?.customMonthlyFeeZar ?? org.subscription?.plan.monthlyFeeZar ?? 0
      ),
      paymentStatus: org.subscription?.paymentStatus ?? "PENDING",
      contractRenewalDate: org.subscription?.contractRenewalDate ?? null,
    }));

    return Response.json({
      metrics: {
        activeGuesthouses: activeOrganizations.length,
        totalGuesthouses: totalClientsEver,
        mrrZar,
        outstandingPaymentsZar,
        monthlyExpensesZar,
        totalSubscriptionRevenueZar,
        monthlyProfitEstimateZar,
        clientRetentionPct,
        totalGuests,
        totalBookings,
        totalCampaigns: campaignCount,
        newConsultations: consultations.filter((c) => c.status === "NEW").length,
      },
      killSwitch,
      queueMode: isRedisQueueEnabled() ? "BULLMQ_REDIS" : "POSTGRES_DURABLE_FALLBACK",
      clients: clientSummaries,
      recentInvoices: invoices.slice(0, 8),
      recentConsultations: consultations,
      recentAuditLogs: auditLogs,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
