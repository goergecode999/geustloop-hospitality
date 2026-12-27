import { prisma } from "./prisma";
import { LoyaltyRewardType } from "@prisma/client";

export async function ensureLoyaltyProgram(organizationId: string, propertyName?: string) {
  const existing = await prisma.loyaltyProgram.findUnique({
    where: { organizationId },
  });
  if (existing) return existing;

  return prisma.loyaltyProgram.create({
    data: {
      organizationId,
      name: propertyName ? `${propertyName} Loyalty Club` : "Returning Guest Loyalty Club",
      isActive: true,
      pointsPerZarSpent: 0.1,
      pointsPerStay: 100,
      returningStayThreshold: 3,
      vipStayThreshold: 5,
      vipSpendThresholdZar: 25000,
      referralBonusPoints: 500,
      referralDiscountPct: 10,
      corporateDiscountPct: 12,
    },
  });
}

export async function awardStayLoyaltyPoints(
  organizationId: string,
  guestId: string,
  bookingId: string,
  bookingValueZar: number,
  bookingReference: string
) {
  const program = await ensureLoyaltyProgram(organizationId);
  if (!program.isActive) return { pointsAwarded: 0, milestoneReached: false };

  const rawPoints = Math.round(
    bookingValueZar * Number(program.pointsPerZarSpent) + program.pointsPerStay
  );
  const pointsAwarded = Math.max(50, rawPoints);

  const expiresAt = new Date(Date.now() + 365 * 24 * 60 * 60 * 1000);

  const guest = await prisma.guest.update({
    where: { id: guestId, organizationId },
    data: {
      loyaltyPoints: { increment: pointsAwarded },
    },
  });

  await prisma.loyaltyTransaction.create({
    data: {
      organizationId,
      guestId,
      bookingId,
      type: "EARNED_STAY",
      points: pointsAwarded,
      description: `Earned from stay ${bookingReference} (R${bookingValueZar.toLocaleString("en-ZA")})`,
      expiresAt,
    },
  });

  let milestoneReached = false;
  if (guest.totalStays >= program.returningStayThreshold) {
    const existingReward = await prisma.loyaltyTransaction.findFirst({
      where: {
        organizationId,
        guestId,
        type: "EARNED_BONUS",
        description: { contains: `${program.returningStayThreshold}-Stay Returning Guest Milestone` },
      },
    });
    if (!existingReward) {
      milestoneReached = true;
      await prisma.guest.update({
        where: { id: guestId, organizationId },
        data: { loyaltyPoints: { increment: 500 } },
      });
      await prisma.loyaltyTransaction.create({
        data: {
          organizationId,
          guestId,
          type: "EARNED_BONUS",
          points: 500,
          rewardStatus: "ISSUED",
          voucherCode: `RETURN-${bookingReference.slice(-4)}-${guestId.slice(-4).toUpperCase()}`,
          description: `${program.returningStayThreshold}-Stay Returning Guest Milestone Reward (+500 bonus points)`,
          expiresAt,
        },
      });
    }
  }

  // Auto-promote VIP based on configured thresholds
  if (
    !guest.isVip &&
    (guest.totalStays >= program.vipStayThreshold ||
      Number(guest.totalSpendZar) >= Number(program.vipSpendThresholdZar))
  ) {
    await prisma.guest.update({
      where: { id: guestId, organizationId },
      data: { isVip: true },
    });
  }

  return { pointsAwarded, milestoneReached };
}

export async function issueRewardToGuest(
  organizationId: string,
  guestId: string,
  rewardId: string
) {
  const reward = await prisma.loyaltyReward.findFirst({
    where: { id: rewardId, organizationId, isActive: true },
  });
  if (!reward) throw new Error("Loyalty reward not found or inactive");

  const guest = await prisma.guest.findFirst({
    where: { id: guestId, organizationId },
  });
  if (!guest) throw new Error("Guest not found");

  if (guest.totalStays < reward.minStaysRequired) {
    throw new Error(
      `Guest requires at least ${reward.minStaysRequired} completed stays to qualify for this reward`
    );
  }

  if (reward.pointsCost > 0 && guest.loyaltyPoints < reward.pointsCost) {
    throw new Error(
      `Insufficient loyalty points (${guest.loyaltyPoints} available, ${reward.pointsCost} required)`
    );
  }

  const voucherCode = `GL-${reward.rewardType.slice(0, 3)}-${Math.random()
    .toString(36)
    .slice(2, 8)
    .toUpperCase()}`;

  const expiresAt =
    reward.validUntil ||
    new Date(Date.now() + 180 * 24 * 60 * 60 * 1000);

  const tx = await prisma.$transaction(async (db) => {
    if (reward.pointsCost > 0) {
      await db.guest.update({
        where: { id: guestId, organizationId },
        data: { loyaltyPoints: { decrement: reward.pointsCost } },
      });
    }

    return db.loyaltyTransaction.create({
      data: {
        organizationId,
        guestId,
        rewardId: reward.id,
        type: reward.rewardType === "REFERRAL_REWARD" ? "REFERRAL_BONUS" : "REDEEMED",
        points: reward.pointsCost > 0 ? -reward.pointsCost : 0,
        rewardStatus: "ISSUED",
        voucherCode,
        description: `Issued reward: ${reward.name}`,
        expiresAt,
      },
    });
  });

  return tx;
}

export async function redeemIssuedReward(
  organizationId: string,
  transactionId: string,
  bookingId?: string
) {
  const tx = await prisma.loyaltyTransaction.findFirst({
    where: { id: transactionId, organizationId },
  });
  if (!tx) throw new Error("Loyalty transaction not found");
  if (tx.rewardStatus !== "ISSUED") {
    throw new Error("Only issued rewards can be redeemed");
  }

  return prisma.loyaltyTransaction.update({
    where: { id: transactionId },
    data: {
      rewardStatus: "REDEEMED",
      bookingId: bookingId || tx.bookingId,
      description: `${tx.description} (Redeemed)`,
    },
  });
}

export function getRewardTypeLabel(type: LoyaltyRewardType): string {
  const map: Record<LoyaltyRewardType, string> = {
    RETURNING_DISCOUNT: "Returning Guest Discount",
    VIP_BENEFIT: "VIP Customer Benefit",
    REPEAT_STAY_REWARD: "Repeat-Stay Reward",
    REFERRAL_REWARD: "Referral Reward",
    CORPORATE_BENEFIT: "Corporate Traveller Benefit",
    SEASONAL_OFFER: "Seasonal Accommodation Offer",
  };
  return map[type] ?? type;
}
