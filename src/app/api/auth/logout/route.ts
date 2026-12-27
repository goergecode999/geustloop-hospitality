import {
  clearSessionCookie,
  getSessionUser,
  revokeCurrentSession,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";

export async function POST() {
  const user = await getSessionUser();
  if (user) {
    await logAudit({
      organizationId: user.organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "AUTH_LOGOUT",
      entityType: "User",
      entityId: user.id,
    });
  }
  await revokeCurrentSession();
  await clearSessionCookie();
  return Response.json({ ok: true });
}
