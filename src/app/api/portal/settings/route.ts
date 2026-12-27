import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { ensureDefaultWorkflowsAndTemplates } from "@/lib/workflows";

const settingsPatchSchema = z.object({
  name: z.string().min(2).optional(),
  email: z.string().email().optional(),
  phone: z.string().nullable().optional(),
  website: z.string().nullable().optional(),
  address: z.string().nullable().optional(),
  city: z.string().nullable().optional(),
  province: z.string().nullable().optional(),
  roomTypes: z.array(z.string()).optional(),
  defaultOtaCommissionPct: z.coerce.number().min(0).max(50).optional(),
  outboundMarketingPaused: z.boolean().optional(),
  dpaText: z.string().optional(),
  privacyNoticeText: z.string().optional(),
  acceptDpa: z.boolean().optional(),
  dataRetentionDays: z.coerce.number().int().min(30).max(3650).optional(),
  whatsappMode: z.enum(["CLICK_TO_CHAT", "OFFICIAL_API"]).optional(),
  whatsappPhoneId: z.string().nullable().optional(),
  whatsappBusinessAccountId: z.string().nullable().optional(),
  adapterToggle: z
    .object({
      adapterId: z.string(),
      isEnabled: z.boolean(),
    })
    .optional(),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "settings:manage",
      searchParams.get("organizationId")
    );

    const [organization, adapters] = await Promise.all([
      prisma.organization.findUnique({
        where: { id: organizationId },
        include: {
          subscription: { include: { plan: true } },
        },
      }),
      prisma.integrationAdapter.findMany({
        where: { organizationId },
        orderBy: { createdAt: "asc" },
      }),
    ]);

    return Response.json({ organization, adapters });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function PATCH(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "settings:manage",
      searchParams.get("organizationId")
    );
    const body = settingsPatchSchema.parse(await request.json());

    if (body.adapterToggle) {
      const adapter = await prisma.integrationAdapter.update({
        where: { id: body.adapterToggle.adapterId, organizationId },
        data: {
          isEnabled: body.adapterToggle.isEnabled,
          status: body.adapterToggle.isEnabled ? "ACTIVE" : "ADAPTER_READY",
        },
      });
      return Response.json({ adapter });
    }

    const updated = await prisma.organization.update({
      where: { id: organizationId },
      data: {
        name: body.name?.trim() ?? undefined,
        email: body.email?.trim().toLowerCase() ?? undefined,
        phone: body.phone ?? undefined,
        website: body.website ?? undefined,
        address: body.address ?? undefined,
        city: body.city ?? undefined,
        province: body.province ?? undefined,
        roomTypes: body.roomTypes ?? undefined,
        defaultOtaCommissionPct: body.defaultOtaCommissionPct ?? undefined,
        outboundMarketingPaused: body.outboundMarketingPaused ?? undefined,
        dpaText: body.dpaText ?? undefined,
        privacyNoticeText: body.privacyNoticeText ?? undefined,
        dpaAcceptedAt: body.acceptDpa ? new Date() : undefined,
        dpaAcceptedBy: body.acceptDpa ? user.email : undefined,
        dataRetentionDays: body.dataRetentionDays ?? undefined,
        whatsappMode: body.whatsappMode ?? undefined,
        whatsappPhoneId: body.whatsappPhoneId ?? undefined,
        whatsappBusinessAccountId: body.whatsappBusinessAccountId ?? undefined,
      },
      include: { subscription: { include: { plan: true } } },
    });

    await logAudit({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action:
        body.outboundMarketingPaused !== undefined
          ? "TENANT_KILL_SWITCH_UPDATED"
          : "ORGANIZATION_SETTINGS_UPDATED",
      entityType: "Organization",
      entityId: organizationId,
      details: {
        outboundMarketingPaused: body.outboundMarketingPaused,
        acceptDpa: body.acceptDpa,
      },
    });

    return Response.json({ organization: updated });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "settings:manage",
      searchParams.get("organizationId")
    );
    await ensureDefaultWorkflowsAndTemplates(organizationId);
    return Response.json({ ok: true, message: "Default workflows and templates verified." });
  } catch (err) {
    return handleApiError(err);
  }
}
