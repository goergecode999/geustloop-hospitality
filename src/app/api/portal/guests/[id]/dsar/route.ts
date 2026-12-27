import { handleApiError, requireTenantContext } from "@/lib/auth";
import { exportGuestPopiaDsar } from "@/lib/crm";
import { logAudit } from "@/lib/audit";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "guests:export",
      searchParams.get("organizationId")
    );
    const { id } = await context.params;

    const dsar = await exportGuestPopiaDsar(organizationId, id);

    await logAudit({
      organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "POPIA_DSAR_EXPORTED",
      entityType: "Guest",
      entityId: id,
    });

    return new Response(JSON.stringify(dsar, null, 2), {
      status: 200,
      headers: {
        "Content-Type": "application/json",
        "Content-Disposition": `attachment; filename="popia-dsar-${id}.json"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
