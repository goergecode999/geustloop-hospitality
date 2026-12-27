import { prisma } from "./prisma";

export interface AuditInput {
  organizationId?: string | null;
  actorUserId?: string | null;
  actorEmail: string;
  actorRole: string;
  action: string;
  entityType: string;
  entityId?: string | null;
  details?: Record<string, unknown>;
  ipAddress?: string | null;
}

export async function logAudit(input: AuditInput): Promise<void> {
  try {
    await prisma.auditLog.create({
      data: {
        organizationId: input.organizationId ?? null,
        actorUserId: input.actorUserId ?? null,
        actorEmail: input.actorEmail,
        actorRole: input.actorRole,
        action: input.action,
        entityType: input.entityType,
        entityId: input.entityId ?? null,
        details: (input.details ?? {}) as object,
        ipAddress: input.ipAddress ?? null,
      },
    });
  } catch (err) {
    console.error("[AuditLog Error]", err);
  }
}

export async function logSystemError(input: {
  organizationId?: string | null;
  level?: "WARN" | "ERROR" | "CRITICAL";
  source: string;
  message: string;
  stack?: string;
  metadata?: Record<string, unknown>;
}): Promise<void> {
  try {
    await prisma.systemErrorLog.create({
      data: {
        organizationId: input.organizationId ?? null,
        level: input.level ?? "ERROR",
        source: input.source,
        message: input.message,
        stack: input.stack ?? null,
        metadata: (input.metadata ?? {}) as object,
      },
    });
  } catch (err) {
    console.error("[SystemErrorLog Error]", err);
  }
}
