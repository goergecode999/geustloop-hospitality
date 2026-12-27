import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, hashPassword, requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { PLATFORM_ROLES, ROLE_PERMISSIONS } from "@/lib/rbac";

const createAdminStaffSchema = z.object({
  fullName: z.string().min(2),
  email: z.string().email(),
  password: z.string().min(8),
  role: z.enum(["SUPER_ADMIN", "ADMIN_STAFF", "SUPPORT_AGENT"]),
  phone: z.string().optional(),
});

export async function GET() {
  try {
    await requireAdmin("admin:staff");

    const staff = await prisma.user.findMany({
      where: { role: { in: PLATFORM_ROLES } },
      select: {
        id: true,
        fullName: true,
        email: true,
        phone: true,
        role: true,
        isActive: true,
        lastLoginAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: "asc" },
    });

    return Response.json({
      staff,
      permissionsMatrix: ROLE_PERMISSIONS,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin("admin:staff");
    const body = createAdminStaffSchema.parse(await request.json());

    const email = body.email.trim().toLowerCase();
    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return Response.json({ error: "A user with that email already exists" }, { status: 409 });
    }

    const user = await prisma.user.create({
      data: {
        fullName: body.fullName,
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
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: "ADMIN_STAFF_CREATED",
      entityType: "User",
      entityId: user.id,
      details: { email: user.email, role: user.role },
    });

    return Response.json({ user }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
