import { prisma } from "@/lib/prisma";
import { handleApiError, getRequestIp } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const token = searchParams.get("token");
    if (!token) {
      return Response.json({ error: "Unsubscribe token is required" }, { status: 400 });
    }

    const guest = await prisma.guest.findUnique({
      where: { unsubscribeToken: token },
      include: {
        organization: { select: { name: true, email: true, privacyNoticeText: true } },
      },
    });

    if (!guest) {
      return Response.json({ error: "Invalid unsubscribe link" }, { status: 404 });
    }

    return Response.json({
      guestName: guest.fullName,
      email: guest.email,
      marketingConsentStatus: guest.marketingConsentStatus,
      organizationName: guest.organization.name,
      organizationEmail: guest.organization.email,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as { token?: string; reason?: string };
    if (!body.token) {
      return Response.json({ error: "Unsubscribe token is required" }, { status: 400 });
    }

    const guest = await prisma.guest.findUnique({
      where: { unsubscribeToken: body.token },
      include: { organization: { select: { name: true } } },
    });
    if (!guest) {
      return Response.json({ error: "Invalid unsubscribe link" }, { status: 404 });
    }

    const ip = getRequestIp(request);
    await prisma.guest.update({
      where: { id: guest.id },
      data: {
        marketingConsentStatus: "OPTED_OUT",
      },
    });

    await prisma.consentRecord.create({
      data: {
        organizationId: guest.organizationId,
        guestId: guest.id,
        channel: "ALL",
        status: "OPTED_OUT",
        legalBasis: "WITHDRAWN",
        source: "POPIA Self-Service Unsubscribe Link",
        notes: body.reason || "Guest opted out via public unsubscribe page",
        ipAddress: ip,
      },
    });

    await logAudit({
      organizationId: guest.organizationId,
      actorEmail: guest.email || "guest@self-service",
      actorRole: "GUEST_SELF_SERVICE",
      action: "POPIA_MARKETING_OPT_OUT",
      entityType: "Guest",
      entityId: guest.id,
      details: { reason: body.reason || "Self-service unsubscribe" },
      ipAddress: ip,
    });

    return Response.json({
      ok: true,
      message: `You have been unsubscribed from marketing communications from ${guest.organization.name} in accordance with POPIA.`,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
