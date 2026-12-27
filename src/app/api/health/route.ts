import { prisma } from "@/lib/prisma";
import { isRedisQueueEnabled } from "@/lib/queue";
import { isGlobalOutboundMarketingStopped } from "@/lib/communications";

export async function GET() {
  try {
    const [orgCount, guestCount, killSwitch] = await Promise.all([
      prisma.organization.count(),
      prisma.guest.count(),
      isGlobalOutboundMarketingStopped(),
    ]);

    return Response.json({
      status: "ok",
      service: "GuestLoop Hospitality Solutions",
      timestamp: new Date().toISOString(),
      database: "connected",
      queueMode: isRedisQueueEnabled() ? "BULLMQ_REDIS" : "POSTGRES_DURABLE_FALLBACK",
      globalEmergencyMarketingStop: killSwitch.stopped,
      metrics: {
        organizations: orgCount,
        guests: guestCount,
      },
    });
  } catch (err) {
    return Response.json(
      {
        status: "error",
        database: "disconnected",
        error: err instanceof Error ? err.message : "Unknown error",
      },
      { status: 503 }
    );
  }
}
