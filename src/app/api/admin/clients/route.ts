import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, hashPassword, requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { ensureDefaultWorkflowsAndTemplates } from "@/lib/workflows";
import { ensureLoyaltyProgram } from "@/lib/loyalty";

const createClientSchema = z.object({
  name: z.string().min(2),
  legalName: z.string().optional(),
  propertyType: z
    .enum([
      "GUESTHOUSE",
      "BOUTIQUE_HOTEL",
      "BNB",
      "SAFARI_LODGE",
      "SELF_CATERING",
      "RESORT",
      "CORPORATE_ACCOMMODATION",
    ])
    .default("GUESTHOUSE"),
  email: z.string().email(),
  phone: z.string().optional(),
  website: z.string().optional(),
  address: z.string().optional(),
  city: z.string().optional(),
  province: z.string().optional(),
  roomTypes: z.array(z.string()).optional(),
  defaultOtaCommissionPct: z.coerce.number().min(0).max(50).default(15),
  // Owner account
  ownerFullName: z.string().min(2),
  ownerEmail: z.string().email(),
  ownerPassword: z.string().min(8),
  // Subscription
  planCode: z.enum(["STARTER", "GROWTH", "PREMIUM"]).default("GROWTH"),
  customMonthlyFeeZar: z.coerce.number().min(0).optional().nullable(),
  contractStartDate: z.string().optional(),
  contractRenewalDate: z.string().optional(),
});

export async function GET() {
  try {
    await requireAdmin("admin:read");
    const [organizations, plans] = await Promise.all([
      prisma.organization.findMany({
        include: {
          users: {
            select: { id: true, fullName: true, email: true, role: true, isActive: true, lastLoginAt: true },
          },
          subscription: { include: { plan: true } },
          _count: { select: { guests: true, bookings: true, campaigns: true, bookingEnquiries: true } },
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.subscriptionPlan.findMany({ where: { isActive: true }, orderBy: { monthlyFeeZar: "asc" } }),
    ]);

    return Response.json({ clients: organizations, plans });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin("admin:write");
    const body = createClientSchema.parse(await request.json());

    const slug = body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .concat(`-${Date.now().toString(36).slice(-4)}`);

    const plan = await prisma.subscriptionPlan.findUnique({
      where: { code: body.planCode },
    });
    if (!plan) {
      return Response.json({ error: "Subscription plan not found" }, { status: 400 });
    }

    const startDate = body.contractStartDate ? new Date(body.contractStartDate) : new Date();
    const renewalDate = body.contractRenewalDate
      ? new Date(body.contractRenewalDate)
      : new Date(startDate.getFullYear() + 1, startDate.getMonth(), startDate.getDate());

    const defaultDpa = `DATA PROCESSING AGREEMENT (POPIA)\nBetween ${body.name} ("Responsible Party") and GuestLoop Hospitality Solutions (Pty) Ltd ("Operator").\n\n1. GuestLoop processes guest contact, stay history, and communication preference records strictly on documented instructions from ${body.name}.\n2. ${body.name} remains the sole Responsible Party under the Protection of Personal Information Act 4 of 2013 (POPIA).\n3. GuestLoop enforces logical tenant isolation, encryption in transit, audit logging, and verified consent enforcement for all marketing communications.`;

    const defaultPrivacy = `POPIA PRIVACY NOTICE — ${body.name}\nWe collect guest contact and stay details to manage reservations, guest preferences, and—only where explicit consent has been granted—returning-guest offers. Guests may opt out, request access, correction, or deletion of their personal information at any time by contacting ${body.email}.`;

    const org = await prisma.organization.create({
      data: {
        name: body.name,
        slug,
        legalName: body.legalName || body.name,
        propertyType: body.propertyType,
        email: body.email.toLowerCase(),
        phone: body.phone || null,
        website: body.website || null,
        address: body.address || null,
        city: body.city || null,
        province: body.province || null,
        roomTypes: body.roomTypes?.length ? body.roomTypes : ["Luxury Suite", "Standard Room"],
        defaultOtaCommissionPct: body.defaultOtaCommissionPct,
        status: "ONBOARDING",
        dpaText: defaultDpa,
        privacyNoticeText: defaultPrivacy,
        onboardingChecklist: {
          propertyProfile: true,
          dpaSigned: false,
          guestsImported: false,
          workflowsConfigured: false,
          staffInvited: true,
        },
        users: {
          create: {
            email: body.ownerEmail.trim().toLowerCase(),
            passwordHash: await hashPassword(body.ownerPassword),
            fullName: body.ownerFullName,
            role: "OWNER",
            isActive: true,
          },
        },
        subscription: {
          create: {
            planId: plan.id,
            customMonthlyFeeZar: body.customMonthlyFeeZar ?? null,
            status: "ACTIVE",
            paymentStatus: "PENDING",
            contractStartDate: startDate,
            contractRenewalDate: renewalDate,
            billingEmail: body.email.toLowerCase(),
          },
        },
        integrationAdapters: {
          create: [
            { provider: "CSV_IMPORT", displayName: "CSV & Excel Booking Import", isEnabled: true, status: "ACTIVE" },
            { provider: "BOOKING_COM_FUTURE", displayName: "Booking.com Connectivity Partner Adapter", isEnabled: false, status: "ADAPTER_READY" },
            { provider: "NIGHTSBRIDGE", displayName: "NightsBridge PMS Adapter", isEnabled: false, status: "ADAPTER_READY" },
            { provider: "SITEMINDER", displayName: "SiteMinder Channel Manager Adapter", isEnabled: false, status: "ADAPTER_READY" },
          ],
        },
      },
      include: {
        users: { select: { id: true, email: true, fullName: true, role: true } },
        subscription: { include: { plan: true } },
      },
    });

    await ensureDefaultWorkflowsAndTemplates(org.id);
    await ensureLoyaltyProgram(org.id, org.name);

    await prisma.loyaltyReward.createMany({
      data: [
        {
          organizationId: org.id,
          name: "Returning Guest 10% Direct Discount",
          description: "Reward for guests returning for their 2nd+ direct stay.",
          rewardType: "RETURNING_DISCOUNT",
          pointsCost: 200,
          discountPct: 10,
          minStaysRequired: 2,
          isActive: true,
        },
        {
          organizationId: org.id,
          name: "3-Stay Milestone VIP Benefit",
          description: "Complimentary sparkling wine & late check-out after 3 completed stays.",
          rewardType: "REPEAT_STAY_REWARD",
          pointsCost: 0,
          discountPct: 12,
          minStaysRequired: 3,
          isActive: true,
        },
        {
          organizationId: org.id,
          name: "Guest Referral Bonus",
          description: "Earn 500 loyalty points + 10% discount when referring another staying guest.",
          rewardType: "REFERRAL_REWARD",
          pointsCost: 0,
          discountPct: 10,
          minStaysRequired: 1,
          isActive: true,
        },
      ],
    });

    await logAudit({
      organizationId: org.id,
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: "CLIENT_REGISTERED",
      entityType: "Organization",
      entityId: org.id,
      details: { name: org.name, planCode: body.planCode, ownerEmail: body.ownerEmail },
    });

    return Response.json({ client: org }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
