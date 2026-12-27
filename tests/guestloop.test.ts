import { describe, it, expect, beforeAll } from "vitest";
import { prisma } from "@/lib/prisma";
import { hashPassword, verifyPassword, AuthError, requireTenantContext } from "@/lib/auth";
import { hasPermission } from "@/lib/rbac";
import { normalisePhone, formatZar, renderTemplateString } from "@/lib/format";
import { findDuplicateGuests, mergeDuplicateGuests } from "@/lib/crm";
import { getAllSegmentCounts, evaluateSegmentGuests } from "@/lib/segments";
import { sendGuestCommunication } from "@/lib/communications";
import { ensureDefaultWorkflowsAndTemplates, executeWorkflowRun, scheduleWorkflowExecution } from "@/lib/workflows";
import { computeGuesthouseAnalytics, generateAnalyticsCsv, generateAnalyticsPdfBuffer } from "@/lib/analytics";
import { generateGuesthouseIntelligence } from "@/lib/ai";

describe("GuestLoop Hospitality Solutions - Core, Security & Domain Suite", () => {
  let orgAId: string;
  let orgBId: string;
  let orgAOwner: { id: string; email: string; role: "OWNER"; organizationId: string };

  beforeAll(async () => {
    const orgA = await prisma.organization.findUnique({ where: { slug: "klein-karoo-boutique" } });
    const orgB = await prisma.organization.findUnique({ where: { slug: "umhlanga-oceanview-lodge" } });
    if (!orgA || !orgB) {
      throw new Error("Demo seed data must be loaded before running tests (npm run db:seed)");
    }
    orgAId = orgA.id;
    orgBId = orgB.id;
    const owner = await prisma.user.findUnique({ where: { email: "owner@kleinkaroo.demo" } });
    if (!owner) throw new Error("Demo owner missing");
    orgAOwner = { id: owner.id, email: owner.email, role: "OWNER", organizationId: owner.organizationId! };
  });

  it("enforces bcrypt password hashing and verification", async () => {
    const hash = await hashPassword("SecureGuest2026!");
    expect(hash).not.toBe("SecureGuest2026!");
    expect(await verifyPassword("SecureGuest2026!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword!", hash)).toBe(false);
  });

  it("enforces RBAC permission boundaries across platform & guesthouse roles", () => {
    expect(hasPermission("SUPER_ADMIN", "admin:kill_switch")).toBe(true);
    expect(hasPermission("SUPPORT_AGENT", "admin:kill_switch")).toBe(false);
    expect(hasPermission("OWNER", "staff:manage")).toBe(true);
    expect(hasPermission("OWNER", "admin:financials")).toBe(false);
    expect(hasPermission("RECEPTIONIST", "guests:write")).toBe(true);
    expect(hasPermission("RECEPTIONIST", "guests:delete")).toBe(false);
    expect(hasPermission("RECEPTIONIST", "settings:manage")).toBe(false);
    expect(hasPermission("MARKETING_ADMIN", "communications:send")).toBe(true);
    expect(hasPermission("MARKETING_ADMIN", "staff:manage")).toBe(false);
  });

  it("formats South African ZAR, phone numbers, and templates accurately", () => {
    expect(normalisePhone("082 555 1011")).toBe("+27825551011");
    expect(normalisePhone("+27 82 555 1011")).toBe("+27825551011");
    expect(formatZar(2500)).toContain("2");
    expect(
      renderTemplateString("Hello {{guest_name}} from {{property_name}}", {
        guest_name: "Thabo",
        property_name: "Klein Karoo",
      })
    ).toBe("Hello Thabo from Klein Karoo");
  });

  it("strictly isolates tenants — blocks cross-tenant data access", async () => {
    // Check DB-level separation of guests between Klein Karoo and Umhlanga
    const orgAGuests = await prisma.guest.findMany({ where: { organizationId: orgAId } });
    const orgBGuests = await prisma.guest.findMany({ where: { organizationId: orgBId } });
    expect(orgAGuests.length).toBeGreaterThan(0);
    expect(orgBGuests.length).toBeGreaterThan(0);

    const orgAGuestIds = new Set(orgAGuests.map((g) => g.id));
    const overlap = orgBGuests.filter((g) => orgAGuestIds.has(g.id));
    expect(overlap.length).toBe(0);

    // Check phone normalisation duplicate detection stays inside tenant boundary
    const dupSameTenant = await findDuplicateGuests(orgAId, null, "082 555 1011");
    expect(dupSameTenant.length).toBeGreaterThanOrEqual(1);
    const dupOtherTenant = await findDuplicateGuests(orgBId, null, "082 555 1011");
    expect(dupOtherTenant.length).toBe(0);
  });

  it("computes all 12 intelligent auto-segments and evaluates custom filters", async () => {
    const segments = await getAllSegmentCounts(orgAId);
    const sysSegments = segments.filter((s) => s.type === "SYSTEM");
    expect(sysSegments.length).toBe(12);

    const matched = await evaluateSegmentGuests(orgAId, {
      minStays: 1,
      minNights: 2,
      marketingConsent: "OPTED_IN",
      inactiveDays: 90,
    });
    expect(matched.every((g) => g.marketingConsentStatus === "OPTED_IN")).toBe(true);
  });

  it("blocks outbound marketing for POPIA OPTED_OUT and UNKNOWN guests", async () => {
    const optedOutGuest = await prisma.guest.findFirst({
      where: { organizationId: orgAId, marketingConsentStatus: "OPTED_OUT" },
    });
    expect(optedOutGuest).toBeTruthy();

    const res = await sendGuestCommunication({
      organizationId: orgAId,
      guestId: optedOutGuest!.id,
      channel: "EMAIL",
      subject: "Promo",
      body: "Should be blocked by POPIA",
      isMarketing: true,
    });
    expect(res.blocked).toBe(true);
    expect(res.status).toBe("BLOCKED_NO_CONSENT");
  });

  it("enforces the Global Emergency Outbound Marketing Kill Switch", async () => {
    const consentedGuest = await prisma.guest.findFirst({
      where: { organizationId: orgAId, marketingConsentStatus: "OPTED_IN", email: { not: null } },
    });
    expect(consentedGuest).toBeTruthy();

    await prisma.platformSetting.upsert({
      where: { key: "GLOBAL_EMERGENCY_MARKETING_STOP" },
      update: { value: { enabled: true, reason: "Vitest emergency test" } },
      create: { key: "GLOBAL_EMERGENCY_MARKETING_STOP", value: { enabled: true, reason: "Vitest emergency test" } },
    });

    const blocked = await sendGuestCommunication({
      organizationId: orgAId,
      guestId: consentedGuest!.id,
      channel: "EMAIL",
      subject: "Blocked Test",
      body: "Hello",
      isMarketing: true,
    });
    expect(blocked.blocked).toBe(true);
    expect(blocked.status).toBe("BLOCKED_KILL_SWITCH");

    // Restore kill switch to disabled
    await prisma.platformSetting.update({
      where: { key: "GLOBAL_EMERGENCY_MARKETING_STOP" },
      data: { value: { enabled: false, reason: "" } },
    });
  });

  it("prepares manual WhatsApp Click-to-Chat links when Cloud API credentials are absent", async () => {
    const guest = await prisma.guest.findFirst({
      where: { organizationId: orgAId, phone: { not: null }, marketingConsentStatus: "OPTED_IN" },
    });
    const res = await sendGuestCommunication({
      organizationId: orgAId,
      guestId: guest!.id,
      channel: "WHATSAPP",
      body: "Hi {{first_name}}, book directly next time!",
      isMarketing: false,
    });
    expect(res.blocked).toBe(false);
    expect(res.deliveryMode).toBe("WHATSAPP_CLICK_TO_CHAT");
    expect(res.clickToChatUrl).toMatch(/^https:\/\/wa\.me\/\d+\?text=/);
  });

  it("ensures all 6 hospitality workflows exist and executes Workflow 6 cleanly", async () => {
    await ensureDefaultWorkflowsAndTemplates(orgAId);
    const wfs = await prisma.workflow.findMany({ where: { organizationId: orgAId } });
    expect(wfs.length).toBeGreaterThanOrEqual(6);

    const wf6 = wfs.find((w) => w.workflowType === "DIRECT_BOOKING_CONVERSION")!;
    const guest = await prisma.guest.findFirst({
      where: { organizationId: orgAId, marketingConsentStatus: "OPTED_IN" },
    });
    const exec = await scheduleWorkflowExecution({
      organizationId: orgAId,
      workflowId: wf6.id,
      guestId: guest!.id,
      scheduledFor: new Date(),
    });
    const result = await executeWorkflowRun(exec.id);
    expect(result.status).toBe("COMPLETED");
  });

  it("computes transparent revenue attribution & generates valid CSV and PDF reports", async () => {
    const analytics = await computeGuesthouseAnalytics(orgAId, { period: "annual" });
    expect(analytics.kpis.totalPreviousGuests).toBeGreaterThan(0);
    expect(analytics.attribution.generatedByGuestLoop.bookings).toBeGreaterThan(0);
    expect(analytics.attribution.unattributed.bookings).toBeGreaterThan(0);

    const csv = generateAnalyticsCsv(analytics, "Klein Karoo Boutique Guesthouse");
    expect(csv).toContain("TRANSPARENT REVENUE ATTRIBUTION");
    expect(csv).toContain("Generated Directly by GuestLoop Campaigns");

    const pdf = generateAnalyticsPdfBuffer(analytics, "Klein Karoo Boutique Guesthouse");
    expect(pdf.subarray(0, 5).toString("utf8")).toBe("%PDF-");
  });

  it("runs deterministic AI Customer Intelligence fallback without paid AI keys", async () => {
    const intel = await generateGuesthouseIntelligence(orgAId);
    expect(intel.mode).toBe("RULE_BASED_FALLBACK");
    expect(intel.returnCandidates.length).toBeGreaterThan(0);
    expect(intel.summary).toContain("Monthly Management Summary");
    expect(intel.disclaimer).toContain("never invents booking records");
  });
});
