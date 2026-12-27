import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, hashPassword, requireTenantContext } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { ROLE_PERMISSIONS, TENANT_ROLES } from "@/lib/rbac";

const staffPostSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_STAFF"),
    fullName: z.string().min(2),
    email: z.string().email(),
    password: z.string().min(8),
    role: z.enum([
      "OWNER",
      "GENERAL_MANAGER",
      "RECEPTIONIST",
      "CRM_MANAGER",
      "MARKETING_ADMIN",
    ]),
    phone: z.string().optional(),
  }),
  z.object({
    action: z.literal("TOGGLE_ACTIVE"),
    userId: z.string().min(1),
    isActive: z.boolean(),
  }),
  z.object({
    action: z.literal("UPDATE_ROLE"),
    userId: z.string().min(1),
    role: z.enum([
      "OWNER",
      "GENERAL_MANAGER",
      "RECEPTIONIST",
      "CRM_MANAGER",
      "MARKETING_ADMIN",
    ]),
  }),
]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "portal:dashboard",
      searchParams.get("organizationId")
    );

    const [staff, activityLogs] = await Promise.all([
      prisma.user.findMany({
        where: { organizationId, role: { in: TENANT_ROLES } },
        select: {
          id: true,
          fullName: true,
          email: true,
          phone: true,
          role: true,
          isActive: true,
          lastLoginAt: true,
          createdAt: true,
          _count: { select: { assignedTasks: true, assignedEnquiries: true } },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.auditLog.findMany({
        where: { organizationId },
        orderBy: { createdAt: "desc" },
        take: 40,
      }),
    ]);

    const roleMatrix = Object.fromEntries(
      TENANT_ROLES.map((r) => [r, ROLE_PERMISSIONS[r]])
    );

    return Response.json({ staff, activityLogs, roleMatrix });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user: actor, organizationId } = await requireTenantContext(
      "staff:manage",
      searchParams.get("organizationId")
    );
    const body = staffPostSchema.parse(await request.json());

    if (body.action === "CREATE_STAFF") {
      const email = body.email.trim().toLowerCase();
      const existing = await prisma.user.findUnique({ where: { email } });
      if (existing) {
        return Response.json({ error: "An account with that email already exists" }, { status: 409 });
      }

      const staffUser = await prisma.user.create({
        data: {
          organizationId,
          fullName: body.fullName.trim(),
          email,
          passwordHash: await hashPassword(body.password),
          role: body.role,
          phone: body.phone || null,
          isActive: true,
        },
        select: {
          id: true,
          fullName: true,
          email: true,
          role: true,
          isActive: true,
          createdAt: true,
        },
      });

      await logAudit({
        organizationId,
        actorUserId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "TENANT_STAFF_CREATED",
        entityType: "User",
        entityId: staffUser.id,
        details: { email: staffUser.email, role: staffUser.role },
      });

      return Response.json({ user: staffUser }, { status: 201 });
    }

    if (body.action === "TOGGLE_ACTIVE") {
      const target = await prisma.user.findFirst({
        where: { id: body.userId, organizationId },
      });
      if (!target) return Response.json({ error: "Staff member not found" }, { status: 404 });
      if (target.id === actor.id && !body.isActive) {
        return Response.json({ error: "You cannot deactivate your own account" }, { status: 400 });
      }

      const updated = await prisma.user.update({
        where: { id: target.id },
        data: { isActive: body.isActive },
        select: { id: true, fullName: true, email: true, role: true, isActive: true },
      });

      await logAudit({
        organizationId,
        actorUserId: actor.id,
        actorEmail: actor.email,
        actorRole: actor.role,
        action: "TENANT_STAFF_STATUS_CHANGED",
        entityType: "User",
        entityId: updated.id,
        details: { isActive: body.isActive },
      });

      return Response.json({ user: updated });
    }

    const target = await prisma.user.findFirst({
      where: { id: body.userId, organizationId },
    });
    if (!target) return Response.json({ error: "Staff member not found" }, { status: 404 });

    const updated = await prisma.user.update({
      where: { id: target.id },
      data: { role: body.role },
      select: { id: true, fullName: true, email: true, role: true, isActive: true },
    });

    await logAudit({
      organizationId,
      actorUserId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: "TENANT_STAFF_ROLE_UPDATED",
      entityType: "User",
      entityId: updated.id,
      details: { role: body.role },
    });

    return Response.json({ user: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
