import bcrypt from "bcryptjs";
import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import crypto from "node:crypto";
import { User, Organization, UserRole } from "@prisma/client";
import { prisma } from "./prisma";
import { hasPermission, isPlatformRole, Permission } from "./rbac";

export const SESSION_COOKIE_NAME = "guestloop_session";

function getJwtSecret(): Uint8Array {
  const secret =
    process.env.AUTH_SECRET ||
    "guestloop-dev-fallback-secret-replace-in-production-32bytes";
  return new TextEncoder().encode(secret);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 12);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export function hashToken(token: string): string {
  return crypto.createHash("sha256").update(token).digest("hex");
}

export interface SessionUser {
  id: string;
  email: string;
  fullName: string;
  role: UserRole;
  organizationId: string | null;
  organization: Pick<
    Organization,
    | "id"
    | "name"
    | "slug"
    | "propertyType"
    | "status"
    | "outboundMarketingPaused"
    | "defaultOtaCommissionPct"
    | "city"
    | "province"
  > | null;
  sessionId: string;
}

export async function createSession(
  userId: string,
  meta?: { ipAddress?: string; userAgent?: string }
): Promise<{ token: string; expiresAt: Date }> {
  const ttlHours = Number(process.env.SESSION_TTL_HOURS || 168);
  const expiresAt = new Date(Date.now() + ttlHours * 60 * 60 * 1000);
  const rawToken = crypto.randomBytes(32).toString("hex");
  const tokenHash = hashToken(rawToken);

  const session = await prisma.userSession.create({
    data: {
      userId,
      tokenHash,
      ipAddress: meta?.ipAddress || null,
      userAgent: meta?.userAgent || null,
      expiresAt,
    },
  });

  const signedJwt = await new SignJWT({
    sid: session.id,
    sub: userId,
    tok: tokenHash,
  })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(Math.floor(expiresAt.getTime() / 1000))
    .sign(getJwtSecret());

  await prisma.user.update({
    where: { id: userId },
    data: { lastLoginAt: new Date() },
  });

  return { token: signedJwt, expiresAt };
}

export async function setSessionCookie(token: string, expiresAt: Date) {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function clearSessionCookie() {
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function getSessionUser(): Promise<SessionUser | null> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return null;

    const { payload } = await jwtVerify(token, getJwtSecret());
    const sid = payload.sid as string | undefined;
    const sub = payload.sub as string | undefined;
    const tokHash = payload.tok as string | undefined;

    if (!sid || !sub || !tokHash) return null;

    const session = await prisma.userSession.findUnique({
      where: { id: sid },
      include: {
        user: {
          include: {
            organization: {
              select: {
                id: true,
                name: true,
                slug: true,
                propertyType: true,
                status: true,
                outboundMarketingPaused: true,
                defaultOtaCommissionPct: true,
                city: true,
                province: true,
              },
            },
          },
        },
      },
    });

    if (
      !session ||
      session.revokedAt ||
      session.expiresAt < new Date() ||
      session.tokenHash !== tokHash ||
      !session.user.isActive
    ) {
      return null;
    }

    // Check if client organization is suspended
    if (
      session.user.organization &&
      session.user.organization.status === "SUSPENDED" &&
      !isPlatformRole(session.user.role)
    ) {
      return null;
    }

    return {
      id: session.user.id,
      email: session.user.email,
      fullName: session.user.fullName,
      role: session.user.role,
      organizationId: session.user.organizationId,
      organization: session.user.organization,
      sessionId: session.id,
    };
  } catch {
    return null;
  }
}

export async function revokeCurrentSession(): Promise<void> {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
    if (!token) return;
    const { payload } = await jwtVerify(token, getJwtSecret());
    const sid = payload.sid as string | undefined;
    if (sid) {
      await prisma.userSession.update({
        where: { id: sid },
        data: { revokedAt: new Date() },
      });
    }
  } catch {
    // Ignore invalid cookie on logout
  }
}

export class AuthError extends Error {
  status: number;
  constructor(message: string, status = 401) {
    super(message);
    this.status = status;
  }
}

export async function requireAuth(): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    throw new AuthError("Authentication required", 401);
  }
  return user;
}

export async function requireAdmin(
  permission: Permission = "admin:read"
): Promise<SessionUser> {
  const user = await requireAuth();
  if (!isPlatformRole(user.role)) {
    throw new AuthError("Platform administrator access required", 403);
  }
  if (!hasPermission(user.role, permission)) {
    throw new AuthError(`Insufficient privileges: ${permission}`, 403);
  }
  return user;
}

export async function requireTenantContext(
  permission?: Permission,
  explicitOrganizationId?: string | null
): Promise<{ user: SessionUser; organizationId: string }> {
  const user = await requireAuth();
  if (permission && !hasPermission(user.role, permission)) {
    throw new AuthError(`Insufficient privileges: ${permission}`, 403);
  }

  // Tenant users are STRICTLY locked to their own organizationId.
  // Even if they try to pass another organizationId in query/body, deny immediately!
  if (!isPlatformRole(user.role)) {
    if (!user.organizationId) {
      throw new AuthError("No organization assigned to account", 403);
    }
    if (explicitOrganizationId && explicitOrganizationId !== user.organizationId) {
      throw new AuthError("Cross-tenant access denied", 403);
    }
    return { user, organizationId: user.organizationId };
  }

  // Platform admins may access a tenant portal when explicitly inspecting a chosen organizationId
  const resolvedOrgId = explicitOrganizationId || user.organizationId;
  if (!resolvedOrgId) {
    throw new AuthError(
      "Organization ID is required for platform administrator access",
      400
    );
  }
  return { user, organizationId: resolvedOrgId };
}

export function handleApiError(err: unknown) {
  if (err instanceof AuthError) {
    return Response.json({ error: err.message }, { status: err.status });
  }
  if (err && typeof err === "object" && "issues" in err) {
    return Response.json(
      { error: "Validation failed", details: (err as { issues: unknown }).issues },
      { status: 400 }
    );
  }
  console.error("[API Error]", err);
  return Response.json(
    { error: err instanceof Error ? err.message : "Internal server error" },
    { status: 500 }
  );
}

export function getRequestIp(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for");
  if (forwarded) return forwarded.split(",")[0].trim();
  return request.headers.get("x-real-ip") || "127.0.0.1";
}

export type SafeUser = Pick<
  User,
  "id" | "email" | "fullName" | "phone" | "role" | "organizationId" | "isActive" | "lastLoginAt"
>;
