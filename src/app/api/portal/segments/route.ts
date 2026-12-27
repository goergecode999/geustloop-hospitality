import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import {
  evaluateSegmentGuests,
  getAllSegmentCounts,
  SegmentRules,
} from "@/lib/segments";
import { logAudit } from "@/lib/audit";

const createSegmentSchema = z.object({
  name: z.string().min(2),
  description: z.string().optional(),
  rules: z.object({
    minStays: z.coerce.number().int().min(0).optional(),
    maxStays: z.coerce.number().int().min(0).optional(),
    minNights: z.coerce.number().int().min(1).optional(),
    marketingConsent: z.enum(["OPTED_IN", "OPTED_OUT", "UNKNOWN"]).optional(),
    inactiveDays: z.coerce.number().int().min(0).optional(),
    travellerTypes: z
      .array(z.enum(["BUSINESS", "HOLIDAY", "FAMILY", "CORPORATE", "COUPLE", "SOLO"]))
      .optional(),
    channels: z
      .array(
        z.enum([
          "DIRECT_GUESTLOOP",
          "DIRECT_WEBSITE",
          "DIRECT_PHONE",
          "DIRECT_WALKIN",
          "BOOKING_COM",
          "AIRBNB",
          "LEKKESLAAP",
          "EXPEDIA",
          "CORPORATE_ACCOUNT",
          "OTHER_OTA",
        ])
      )
      .optional(),
    minSpendZar: z.coerce.number().min(0).optional(),
    isVip: z.boolean().optional(),
  }),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "segments:manage",
      searchParams.get("organizationId")
    );
    const segmentId = searchParams.get("segmentId");

    const segments = await getAllSegmentCounts(organizationId);

    if (segmentId) {
      const target = segments.find((s) => s.id === segmentId);
      if (!target) {
        return Response.json({ error: "Segment not found" }, { status: 404 });
      }
      const matchingGuests = await evaluateSegmentGuests(
        organizationId,
        (target.rules ?? {}) as SegmentRules,
        target.type === "SYSTEM" ? target.slug : undefined
      );
      return Response.json({ segments, selectedSegment: target, guests: matchingGuests });
    }

    return Response.json({ segments });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "segments:manage",
      searchParams.get("organizationId")
    );
    const body = createSegmentSchema.parse(await request.json());

    const previewOnly = searchParams.get("preview") === "true";
    const matchingGuests = await evaluateSegmentGuests(organizationId, body.rules as SegmentRules);

    if (previewOnly) {
      return Response.json({
        matchCount: matchingGuests.length,
        marketingEligibleCount: matchingGuests.filter(
          (g) => g.marketingConsentStatus === "OPTED_IN"
        ).length,
        guests: matchingGuests.slice(0, 50),
      });
    }

    const slug = body.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "")
      .concat(`-${Date.now().toString(36).slice(-4)}`);

    const segment = await prisma.segment.create({
      data: {
        organizationId,
        name: body.name.trim(),
        slug,
        description: body.description?.trim() || null,
        type: "CUSTOM",
        rules: body.rules as object,
        createdById: user.id,
      },
    });

    await logAudit({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "SEGMENT_CREATED",
      entityType: "Segment",
      entityId: segment.id,
      details: { name: segment.name, matchCount: matchingGuests.length },
    });

    return Response.json(
      {
        segment,
        matchCount: matchingGuests.length,
        marketingEligibleCount: matchingGuests.filter(
          (g) => g.marketingConsentStatus === "OPTED_IN"
        ).length,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
