import { getSessionUser, handleApiError } from "@/lib/auth";
import { ROLE_PERMISSIONS } from "@/lib/rbac";

export async function GET() {
  try {
    const user = await getSessionUser();
    if (!user) {
      return Response.json({ authenticated: false, user: null }, { status: 401 });
    }
    return Response.json({
      authenticated: true,
      user,
      permissions: ROLE_PERMISSIONS[user.role] ?? [],
    });
  } catch (err) {
    return handleApiError(err);
  }
}
