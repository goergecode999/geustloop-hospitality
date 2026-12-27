import { UserRole } from "@prisma/client";

export type Permission =
  | "admin:read"
  | "admin:write"
  | "admin:financials"
  | "admin:kill_switch"
  | "admin:staff"
  | "admin:system"
  | "portal:dashboard"
  | "guests:read"
  | "guests:write"
  | "guests:delete"
  | "guests:export"
  | "segments:manage"
  | "communications:read"
  | "communications:send"
  | "workflows:read"
  | "workflows:manage"
  | "enquiries:read"
  | "enquiries:manage"
  | "bookings:manage"
  | "loyalty:read"
  | "loyalty:manage"
  | "feedback:manage"
  | "intelligence:read"
  | "reports:read"
  | "reports:export"
  | "staff:manage"
  | "settings:manage";

export const PLATFORM_ROLES: UserRole[] = [
  "SUPER_ADMIN",
  "ADMIN_STAFF",
  "SUPPORT_AGENT",
];

export const TENANT_ROLES: UserRole[] = [
  "OWNER",
  "GENERAL_MANAGER",
  "RECEPTIONIST",
  "CRM_MANAGER",
  "MARKETING_ADMIN",
];

export const ROLE_PERMISSIONS: Record<UserRole, Permission[]> = {
  SUPER_ADMIN: [
    "admin:read",
    "admin:write",
    "admin:financials",
    "admin:kill_switch",
    "admin:staff",
    "admin:system",
    "portal:dashboard",
    "guests:read",
    "guests:write",
    "guests:delete",
    "guests:export",
    "segments:manage",
    "communications:read",
    "communications:send",
    "workflows:read",
    "workflows:manage",
    "enquiries:read",
    "enquiries:manage",
    "bookings:manage",
    "loyalty:read",
    "loyalty:manage",
    "feedback:manage",
    "intelligence:read",
    "reports:read",
    "reports:export",
    "staff:manage",
    "settings:manage",
  ],
  ADMIN_STAFF: [
    "admin:read",
    "admin:write",
    "admin:financials",
    "portal:dashboard",
    "guests:read",
    "segments:manage",
    "communications:read",
    "workflows:read",
    "enquiries:read",
    "reports:read",
    "reports:export",
  ],
  SUPPORT_AGENT: [
    "admin:read",
    "portal:dashboard",
    "guests:read",
    "communications:read",
    "workflows:read",
    "enquiries:read",
    "reports:read",
  ],
  OWNER: [
    "portal:dashboard",
    "guests:read",
    "guests:write",
    "guests:delete",
    "guests:export",
    "segments:manage",
    "communications:read",
    "communications:send",
    "workflows:read",
    "workflows:manage",
    "enquiries:read",
    "enquiries:manage",
    "bookings:manage",
    "loyalty:read",
    "loyalty:manage",
    "feedback:manage",
    "intelligence:read",
    "reports:read",
    "reports:export",
    "staff:manage",
    "settings:manage",
  ],
  GENERAL_MANAGER: [
    "portal:dashboard",
    "guests:read",
    "guests:write",
    "guests:delete",
    "guests:export",
    "segments:manage",
    "communications:read",
    "communications:send",
    "workflows:read",
    "workflows:manage",
    "enquiries:read",
    "enquiries:manage",
    "bookings:manage",
    "loyalty:read",
    "loyalty:manage",
    "feedback:manage",
    "intelligence:read",
    "reports:read",
    "reports:export",
    "staff:manage",
    "settings:manage",
  ],
  CRM_MANAGER: [
    "portal:dashboard",
    "guests:read",
    "guests:write",
    "guests:delete",
    "guests:export",
    "segments:manage",
    "communications:read",
    "communications:send",
    "workflows:read",
    "workflows:manage",
    "enquiries:read",
    "enquiries:manage",
    "bookings:manage",
    "loyalty:read",
    "loyalty:manage",
    "feedback:manage",
    "intelligence:read",
    "reports:read",
    "reports:export",
  ],
  MARKETING_ADMIN: [
    "portal:dashboard",
    "guests:read",
    "guests:write",
    "guests:export",
    "segments:manage",
    "communications:read",
    "communications:send",
    "workflows:read",
    "workflows:manage",
    "enquiries:read",
    "loyalty:read",
    "intelligence:read",
    "reports:read",
    "reports:export",
  ],
  RECEPTIONIST: [
    "portal:dashboard",
    "guests:read",
    "guests:write",
    "communications:read",
    "communications:send",
    "workflows:read",
    "enquiries:read",
    "enquiries:manage",
    "bookings:manage",
    "loyalty:read",
    "feedback:manage",
  ],
};

export function isPlatformRole(role: UserRole): boolean {
  return PLATFORM_ROLES.includes(role);
}

export function isTenantRole(role: UserRole): boolean {
  return TENANT_ROLES.includes(role);
}

export function hasPermission(role: UserRole, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.includes(permission) ?? false;
}

export function getRoleLabel(role: UserRole): string {
  const labels: Record<UserRole, string> = {
    SUPER_ADMIN: "Super Administrator",
    ADMIN_STAFF: "GuestLoop Administrator",
    SUPPORT_AGENT: "Support Specialist",
    OWNER: "Property Owner",
    GENERAL_MANAGER: "General Manager",
    RECEPTIONIST: "Receptionist",
    CRM_MANAGER: "Customer Relationship Manager",
    MARKETING_ADMIN: "Marketing Administrator",
  };
  return labels[role] ?? role;
}
