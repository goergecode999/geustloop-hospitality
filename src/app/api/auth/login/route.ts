import { z } from "zod";
import { prisma } from "@/lib/prisma";
import {
  createSession,
  getRequestIp,
  handleApiError,
  setSessionCookie,
  verifyPassword,
} from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { isPlatformRole } from "@/lib/rbac";

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  portal: z.enum(["admin", "portal"]).optional(),
});

export async function POST(request: Request) {
  try {
    const body = loginSchema.parse(await request.json());
    const email = body.email.trim().toLowerCase();

    const user = await prisma.user.findUnique({
      where: { email },
      include: { organization: true },
    });

    if (!user || !user.isActive) {
      return Response.json(
        { error: "Invalid email address or password" },
        { status: 401 }
      );
    }

    const valid = await verifyPassword(body.password, user.passwordHash);
    if (!valid) {
      await logAudit({
        organizationId: user.organizationId,
        actorUserId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: "AUTH_LOGIN_FAILED",
        entityType: "User",
        entityId: user.id,
        ipAddress: getRequestIp(request),
      });
      return Response.json(
        { error: "Invalid email address or password" },
        { status: 401 }
      );
    }

    if (
      !isPlatformRole(user.role) &&
      user.organization &&
      user.organization.status === "SUSPENDED"
    ) {
      return Response.json(
        {
          error:
            "This establishment account is currently suspended. Please contact GuestLoop support.",
        },
        { status: 403 }
      );
    }

    const { token, expiresAt } = await createSession(user.id, {
      ipAddress: getRequestIp(request),
      userAgent: request.headers.get("user-agent") || undefined,
    });
    await setSessionCookie(token, expiresAt);

    await logAudit({
      organizationId: user.organizationId,
      actorUserId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: "AUTH_LOGIN",
      entityType: "User",
      entityId: user.id,
      details: { portal: body.portal || (isPlatformRole(user.role) ? "admin" : "portal") },
      ipAddress: getRequestIp(request),
    });

    return Response.json({
      user: {
        id: user.id,
        email: user.email,
        fullName: user.fullName,
        role: user.role,
        organizationId: user.organizationId,
        organization: user.organization
          ? {
              id: user.organization.id,
              name: user.organization.name,
              slug: user.organization.slug,
              propertyType: user.organization.propertyType,
              status: user.organization.status,
            }
          : null,
      },
      redirectTo: isPlatformRole(user.role) ? "/admin" : "/portal",
    });
  } catch (err) {
    return handleApiError(err);
  }
}
