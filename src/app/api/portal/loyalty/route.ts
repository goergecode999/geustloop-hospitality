import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import {
  ensureLoyaltyProgram,
  issueRewardToGuest,
  redeemIssuedReward,
} from "@/lib/loyalty";
import { logAudit } from "@/lib/audit";

const loyaltyPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_REWARD"),
    name: z.string().min(2),
    description: z.string().min(2),
    rewardType: z.enum([
      "RETURNING_DISCOUNT",
      "VIP_BENEFIT",
      "REPEAT_STAY_REWARD",
      "REFERRAL_REWARD",
      "CORPORATE_BENEFIT",
      "SEASONAL_OFFER",
    ]),
    pointsCost: z.coerce.number().int().min(0).default(0),
    discountPct: z.coerce.number().min(0).max(100).optional().nullable(),
    discountAmountZar: z.coerce.number().min(0).optional().nullable(),
    minStaysRequired: z.coerce.number().int().min(0).default(0),
    validUntil: z.string().optional().nullable(),
  }),
  z.object({
    action: z.literal("ISSUE_REWARD"),
    guestId: z.string().min(1),
    rewardId: z.string().min(1),
  }),
  z.object({
    action: z.literal("REDEEM_REWARD"),
    transactionId: z.string().min(1),
    bookingId: z.string().optional(),
  }),
  z.object({
    action: z.literal("EXPIRE_REWARD"),
    transactionId: z.string().min(1),
  }),
]);

const loyaltyPatchSchema = z.object({
  name: z.string().min(2).optional(),
  isActive: z.boolean().optional(),
  pointsPerZarSpent: z.coerce.number().min(0).max(10).optional(),
  pointsPerStay: z.coerce.number().int().min(0).max(50000).optional(),
  returningStayThreshold: z.coerce.number().int().min(1).max(20).optional(),
  vipStayThreshold: z.coerce.number().int().min(1).max(50).optional(),
  vipSpendThresholdZar: z.coerce.number().min(0).optional(),
  referralBonusPoints: z.coerce.number().int().min(0).max(50000).optional(),
  referralDiscountPct: z.coerce.number().min(0).max(50).optional(),
  corporateDiscountPct: z.coerce.number().min(0).max(50).optional(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "loyalty:read",
      searchParams.get("organizationId")
    );

    const [program, rewards, transactions, guests] = await Promise.all([
      ensureLoyaltyProgram(organizationId),
      prisma.loyaltyReward.findMany({
        where: { organizationId },
        orderBy: { createdAt: "desc" },
      }),
      prisma.loyaltyTransaction.findMany({
        where: { organizationId },
        include: {
          guest: { select: { id: true, fullName: true, email: true, totalStays: true, loyaltyPoints: true } },
          reward: { select: { id: true, name: true, rewardType: true } },
        },
        orderBy: { createdAt: "desc" },
        take: 60,
      }),
      prisma.guest.findMany({
        where: { organizationId, isArchived: false, mergedIntoGuestId: null, anonymisedAt: null },
        select: {
          id: true,
          fullName: true,
          email: true,
          totalStays: true,
          totalSpendZar: true,
          loyaltyPoints: true,
          isVip: true,
          travellerType: true,
        },
        orderBy: { loyaltyPoints: "desc" },
        take: 50,
      }),
    ]);

    const stats = {
      issuedCount: transactions.filter((t) => t.rewardStatus === "ISSUED").length,
      redeemedCount: transactions.filter((t) => t.rewardStatus === "REDEEMED").length,
      expiredCount: transactions.filter((t) => t.rewardStatus === "EXPIRED").length,
      totalPointsInCirculation: guests.reduce((s, g) => s + g.loyaltyPoints, 0),
      returningMilestoneQualified: guests.filter(
        (g) => g.totalStays >= program.returningStayThreshold
      ).length,
    };

    return Response.json({ program, rewards, transactions, guests, stats });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "loyalty:manage",
      searchParams.get("organizationId")
    );
    const body = loyaltyPatchSchema.parse(await request.json());

    await ensureLoyaltyProgram(organizationId);
    const program = await prisma.loyaltyProgram.update({
      where: { organizationId },
      data: body,
    });

    await logAudit({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "LOYALTY_RULES_UPDATED",
      entityType: "LoyaltyProgram",
      entityId: program.id,
      details: { ...body },
    });

    return Response.json({ program });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "loyalty:manage",
      searchParams.get("organizationId")
    );
    const body = loyaltyPostSchema.parse(await request.json());

    if (body.action === "CREATE_REWARD") {
      const reward = await prisma.loyaltyReward.create({
        data: {
          organizationId,
          name: body.name,
          description: body.description,
          rewardType: body.rewardType,
          pointsCost: body.pointsCost,
          discountPct: body.discountPct ?? null,
          discountAmountZar: body.discountAmountZar ?? null,
          minStaysRequired: body.minStaysRequired,
          validUntil: body.validUntil ? new Date(body.validUntil) : null,
        },
      });
      return Response.json({ reward }, { status: 201 });
    }

    if (body.action === "ISSUE_REWARD") {
      const tx = await issueRewardToGuest(organizationId, body.guestId, body.rewardId);
      await logAudit({
        organizationId,
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "LOYALTY_REWARD_ISSUED",
        entityType: "LoyaltyTransaction",
        entityId: tx.id,
        details: { guestId: body.guestId, rewardId: body.rewardId, voucherCode: tx.voucherCode },
      });
      return Response.json({ transaction: tx }, { status: 201 });
    }

    if (body.action === "REDEEM_REWARD") {
      const tx = await redeemIssuedReward(organizationId, body.transactionId, body.bookingId);
      return Response.json({ transaction: tx });
    }

    const tx = await prisma.loyaltyTransaction.update({
      where: { id: body.transactionId, organizationId },
      data: { rewardStatus: "EXPIRED" },
    });
    return Response.json({ transaction: tx });
  } catch (err) {
    return handleApiError(err);
  }
}
