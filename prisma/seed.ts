import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { normalisePhone, daysAgo, daysFromNow } from "../src/lib/format";
import { ensureDefaultWorkflowsAndTemplates, executeWorkflowRun, scheduleWorkflowExecution } from "../src/lib/workflows";
import { ensureLoyaltyProgram, awardStayLoyaltyPoints } from "../src/lib/loyalty";
import { getAllSegmentCounts } from "../src/lib/segments";

const prisma = new PrismaClient();

async function main() {
  console.log("Seeding GuestLoop Hospitality Solutions database...");

  const adminHash = await bcrypt.hash("AdminPass2026!", 10);
  const demoHash = await bcrypt.hash("DemoPass2026!", 10);

  // 1. Subscription Plans (Starter R2,500 | Growth R4,500 | Premium R7,500)
  const starterPlan = await prisma.subscriptionPlan.upsert({
    where: { code: "STARTER" },
    update: { monthlyFeeZar: 2500 },
    create: {
      code: "STARTER",
      name: "Starter",
      description: "Essential hospitality CRM & post-stay guest retention for boutique guesthouses and B&Bs.",
      monthlyFeeZar: 2500,
      maxGuests: 1500,
      maxStaff: 3,
      features: [
        "Isolated Guesthouse CRM & Guest Profiles",
        "CSV & Excel Guest Import + Duplicate Detection",
        "12 Intelligent Auto-Segments + Custom Segments",
        "3 Automated Guest Retention Workflows",
        "Email Templates & Manual WhatsApp Click-to-Chat",
        "Direct Booking Enquiry Pipeline & Monthly Reports",
      ],
    },
  });

  const growthPlan = await prisma.subscriptionPlan.upsert({
    where: { code: "GROWTH" },
    update: { monthlyFeeZar: 4500 },
    create: {
      code: "GROWTH",
      name: "Growth",
      description: "Full retention automation, loyalty club & transparent revenue attribution for growing properties.",
      monthlyFeeZar: 4500,
      maxGuests: 5000,
      maxStaff: 10,
      features: [
        "Everything in Starter",
        "All 6 Automated Guest Retention Workflows",
        "Loyalty & Referral Programme + Voucher Tracking",
        "Customer Feedback & Negative Complaint Alerts",
        "Rule-Based AI Customer Intelligence & Timing",
        "Transparent Revenue Attribution & PDF/CSV Reports",
      ],
    },
  });

  const premiumPlan = await prisma.subscriptionPlan.upsert({
    where: { code: "PREMIUM" },
    update: { monthlyFeeZar: 7500 },
    create: {
      code: "PREMIUM",
      name: "Premium",
      description: "Multi-property hospitality groups, lodges & resorts requiring official WhatsApp API & AI API.",
      monthlyFeeZar: 7500,
      maxGuests: 25000,
      maxStaff: 30,
      features: [
        "Everything in Growth",
        "Official WhatsApp Business Cloud API Adapter",
        "Optional External AI API Enhancement",
        "Unlimited Custom Segments & Priority Onboarding",
        "Dedicated Retention Consultancy Quarterly Review",
        "Custom POPIA DPA & Multi-Role Staff Governance",
      ],
    },
  });

  // 2. Platform Settings
  await prisma.platformSetting.upsert({
    where: { key: "GLOBAL_EMERGENCY_MARKETING_STOP" },
    update: {},
    create: {
      key: "GLOBAL_EMERGENCY_MARKETING_STOP",
      value: { enabled: false, reason: "", updatedBy: "admin@guestloop.co.za", updatedAt: new Date().toISOString() },
      description: "Global emergency kill switch to stop all outbound marketing communications across all tenants.",
    },
  });

  // 3. Platform Admin Users
  const superAdmin = await prisma.user.upsert({
    where: { email: "admin@guestloop.co.za" },
    update: { passwordHash: adminHash, role: "SUPER_ADMIN", isActive: true },
    create: {
      email: "admin@guestloop.co.za",
      passwordHash: adminHash,
      fullName: "Thabo Mokoena",
      phone: "+27 82 555 0100",
      role: "SUPER_ADMIN",
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "ops@guestloop.co.za" },
    update: { passwordHash: adminHash, role: "ADMIN_STAFF", isActive: true },
    create: {
      email: "ops@guestloop.co.za",
      passwordHash: adminHash,
      fullName: "Annelize van der Merwe",
      phone: "+27 82 555 0102",
      role: "ADMIN_STAFF",
      isActive: true,
    },
  });

  await prisma.user.upsert({
    where: { email: "support@guestloop.co.za" },
    update: { passwordHash: adminHash, role: "SUPPORT_AGENT", isActive: true },
    create: {
      email: "support@guestloop.co.za",
      passwordHash: adminHash,
      fullName: "Sipho Ndlovu",
      phone: "+27 82 555 0103",
      role: "SUPPORT_AGENT",
      isActive: true,
    },
  });

  // 4. Three Fictional South African Guesthouses (Strictly Isolated Tenants)
  const orgConfigs = [
    {
      slug: "klein-karoo-boutique",
      name: "Klein Karoo Boutique Guesthouse",
      legalName: "Klein Karoo Hospitality (Pty) Ltd",
      vatNumber: "4890261842",
      propertyType: "GUESTHOUSE" as const,
      email: "reservations@kleinkarooguesthouse.co.za",
      phone: "+27 44 272 4100",
      website: "https://kleinkarooguesthouse.co.za",
      address: "14 Baron van Reede Street",
      city: "Oudtshoorn",
      province: "Western Cape",
      roomTypes: ["Karoo Luxury Suite", "Olive Grove Cottage", "Courtyard Family Room", "Executive Suite"],
      defaultOtaCommissionPct: 15.0,
      plan: growthPlan,
      owner: { email: "owner@kleinkaroo.demo", fullName: "Marelize Botha", phone: "+27 82 441 9001" },
      subPaymentStatus: "PAID" as const,
    },
    {
      slug: "umhlanga-oceanview-lodge",
      name: "Umhlanga Oceanview Lodge",
      legalName: "Umhlanga Coastal Stays (Pty) Ltd",
      vatNumber: "4720918341",
      propertyType: "BOUTIQUE_HOTEL" as const,
      email: "stay@umhlangaoceanview.co.za",
      phone: "+27 31 561 8820",
      website: "https://umhlangaoceanview.co.za",
      address: "88 Lighthouse Road, Umhlanga Rocks",
      city: "Umhlanga",
      province: "KwaZulu-Natal",
      roomTypes: ["Indian Ocean Penthouse", "Sea-Facing Deluxe King", "Coastal Business Suite", "Lagoon Twin Room"],
      defaultOtaCommissionPct: 16.0,
      plan: premiumPlan,
      owner: { email: "owner@umhlangaocean.demo", fullName: "Rajesh Naidoo", phone: "+27 83 781 2204" },
      subPaymentStatus: "PAID" as const,
    },
    {
      slug: "stellenbosch-vineyard-cottage",
      name: "Stellenbosch Vineyard Cottage",
      legalName: "Winelands Retreats CC",
      vatNumber: "4610829104",
      propertyType: "BNB" as const,
      email: "bookings@stellenboschvine.co.za",
      phone: "+27 21 887 3315",
      website: "https://stellenboschvine.co.za",
      address: "7 Devon Valley Road",
      city: "Stellenbosch",
      province: "Western Cape",
      roomTypes: ["Vineyard View Suite", "Cape Dutch Loft", "Cellar Door Garden Room"],
      defaultOtaCommissionPct: 15.0,
      plan: starterPlan,
      owner: { email: "owner@stellenboschvine.demo", fullName: "Pieter du Toit", phone: "+27 84 602 1188" },
      subPaymentStatus: "PENDING" as const,
    },
  ];

  const createdOrgs = [];

  for (const cfg of orgConfigs) {
    const org = await prisma.organization.upsert({
      where: { slug: cfg.slug },
      update: { name: cfg.name, status: "ACTIVE" },
      create: {
        name: cfg.name,
        slug: cfg.slug,
        legalName: cfg.legalName,
        vatNumber: cfg.vatNumber,
        propertyType: cfg.propertyType,
        email: cfg.email,
        phone: cfg.phone,
        website: cfg.website,
        address: cfg.address,
        city: cfg.city,
        province: cfg.province,
        country: "South Africa",
        roomTypes: cfg.roomTypes,
        defaultOtaCommissionPct: cfg.defaultOtaCommissionPct,
        status: "ACTIVE",
        whatsappMode: "CLICK_TO_CHAT",
        dpaAcceptedAt: daysAgo(140),
        dpaAcceptedBy: superAdmin.email,
        onboardingChecklist: {
          propertyProfile: true,
          dpaSigned: true,
          guestsImported: true,
          workflowsConfigured: true,
          staffInvited: true,
        },
        dpaText: `DATA PROCESSING AGREEMENT (POPIA ACT 4 OF 2013)\nResponsible Party: ${cfg.legalName}\nAuthorised Operator: GuestLoop Hospitality Solutions (Pty) Ltd\n\n1. Scope: GuestLoop processes guest contact, stay history, feedback, and marketing consent records strictly on documented instructions from ${cfg.name}.\n2. Tenant Separation: All records are stored in logically isolated PostgreSQL tenant scopes.\n3. Consent & Opt-Out: GuestLoop enforces verified POPIA marketing consent and immediate opt-out processing.`,
        privacyNoticeText: `POPIA PRIVACY NOTICE — ${cfg.name}\nWe value your privacy and comply with South Africa's Protection of Personal Information Act (POPIA). Historical booking records are never used for promotional marketing without your explicit consent. Contact ${cfg.email} to access, correct, export, or erase your data.`,
        dataRetentionDays: 1825,
      },
    });

    // Create Owner + Staff accounts
    const ownerUser = await prisma.user.upsert({
      where: { email: cfg.owner.email },
      update: { passwordHash: demoHash, organizationId: org.id, role: "OWNER", isActive: true },
      create: {
        organizationId: org.id,
        email: cfg.owner.email,
        passwordHash: demoHash,
        fullName: cfg.owner.fullName,
        phone: cfg.owner.phone,
        role: "OWNER",
        isActive: true,
      },
    });

    const gmUser = await prisma.user.upsert({
      where: { email: `gm@${cfg.slug}.demo` },
      update: {},
      create: {
        organizationId: org.id,
        email: `gm@${cfg.slug}.demo`,
        passwordHash: demoHash,
        fullName: `${cfg.city} General Manager`,
        phone: "+27 82 555 0211",
        role: "GENERAL_MANAGER",
        isActive: true,
      },
    });

    const receptionUser = await prisma.user.upsert({
      where: { email: `reception@${cfg.slug}.demo` },
      update: {},
      create: {
        organizationId: org.id,
        email: `reception@${cfg.slug}.demo`,
        passwordHash: demoHash,
        fullName: `${cfg.city} Front Desk`,
        role: "RECEPTIONIST",
        isActive: true,
      },
    });

    const crmUser = await prisma.user.upsert({
      where: { email: `crm@${cfg.slug}.demo` },
      update: {},
      create: {
        organizationId: org.id,
        email: `crm@${cfg.slug}.demo`,
        passwordHash: demoHash,
        fullName: `${cfg.city} Retention Coordinator`,
        role: "CRM_MANAGER",
        isActive: true,
      },
    });

    // Subscription
    const sub = await prisma.clientSubscription.upsert({
      where: { organizationId: org.id },
      update: {},
      create: {
        organizationId: org.id,
        planId: cfg.plan.id,
        status: "ACTIVE",
        paymentStatus: cfg.subPaymentStatus,
        contractStartDate: daysAgo(180),
        contractRenewalDate: daysFromNow(185),
        billingEmail: cfg.email,
        notes: `Onboarded on ${cfg.plan.name} retention package`,
      },
    });

    // Invoices (6 months history)
    const fee = Number(cfg.plan.monthlyFeeZar);
    const vat = Number((fee * 0.15).toFixed(2));
    const total = Number((fee + vat).toFixed(2));

    for (let m = 5; m >= 0; m--) {
      const invDate = new Date();
      invDate.setMonth(invDate.getMonth() - m);
      invDate.setDate(1);
      const dueDate = new Date(invDate);
      dueDate.setDate(dueDate.getDate() + 14);
      const invNum = `GL-INV-${invDate.getFullYear()}${String(invDate.getMonth() + 1).padStart(2, "0")}-${cfg.slug.slice(0, 3).toUpperCase()}`;
      const isCurrentPending = m === 0 && cfg.subPaymentStatus === "PENDING";

      await prisma.clientInvoice.upsert({
        where: { invoiceNumber: invNum },
        update: {},
        create: {
          organizationId: org.id,
          subscriptionId: sub.id,
          invoiceNumber: invNum,
          issueDate: invDate,
          dueDate,
          amountZar: fee,
          vatAmountZar: vat,
          totalZar: total,
          status: isCurrentPending ? "SENT" : "PAID",
          paidAt: isCurrentPending ? null : new Date(invDate.getTime() + 5 * 86400000),
          paymentMethod: isCurrentPending ? null : "EFT Bank Transfer",
          notes: `GuestLoop ${cfg.plan.name} Package — ${cfg.name}`,
        },
      });
    }

    // Integration Adapters
    const adapters = [
      { provider: "CSV_IMPORT", displayName: "CSV & Excel Booking Import", isEnabled: true, status: "ACTIVE", lastSyncAt: daysAgo(2) },
      { provider: "BOOKING_COM_FUTURE", displayName: "Booking.com Authorised Partner Adapter", isEnabled: false, status: "ADAPTER_READY" },
      { provider: "NIGHTSBRIDGE", displayName: "NightsBridge PMS Adapter", isEnabled: false, status: "ADAPTER_READY" },
      { provider: "SITEMINDER", displayName: "SiteMinder Channel Manager Adapter", isEnabled: false, status: "ADAPTER_READY" },
    ];
    for (const a of adapters) {
      await prisma.integrationAdapter.upsert({
        where: { organizationId_provider: { organizationId: org.id, provider: a.provider } },
        update: {},
        create: { organizationId: org.id, ...a },
      });
    }

    // Default Workflows, Templates, System Segments, Loyalty Program
    await ensureDefaultWorkflowsAndTemplates(org.id);
    await getAllSegmentCounts(org.id);
    await ensureLoyaltyProgram(org.id, org.name);

    // Default Loyalty Rewards
    const existingRewards = await prisma.loyaltyReward.count({ where: { organizationId: org.id } });
    if (existingRewards === 0) {
      await prisma.loyaltyReward.createMany({
        data: [
          {
            organizationId: org.id,
            name: "Returning Guest 10% Direct Discount",
            description: "Save 10% when booking your 2nd+ stay directly with us.",
            rewardType: "RETURNING_DISCOUNT",
            pointsCost: 200,
            discountPct: 10,
            minStaysRequired: 2,
            isActive: true,
          },
          {
            organizationId: org.id,
            name: "3-Stay Milestone VIP Benefit",
            description: "Complimentary bottle of estate wine, room upgrade (subject to availability) & 12% direct discount.",
            rewardType: "REPEAT_STAY_REWARD",
            pointsCost: 0,
            discountPct: 12,
            minStaysRequired: 3,
            isActive: true,
          },
          {
            organizationId: org.id,
            name: "VIP Complimentary Sunset Platter",
            description: "Exclusive VIP experience for high-lifetime-value repeat visitors.",
            rewardType: "VIP_BENEFIT",
            pointsCost: 600,
            discountAmountZar: 750,
            minStaysRequired: 4,
            isActive: true,
          },
          {
            organizationId: org.id,
            name: "Friend & Family Referral Reward",
            description: "Refer a fellow traveller and receive 500 loyalty points + 10% off your next visit.",
            rewardType: "REFERRAL_REWARD",
            pointsCost: 0,
            discountPct: 10,
            minStaysRequired: 1,
            isActive: true,
          },
          {
            organizationId: org.id,
            name: "Corporate Traveller Preferred Rate",
            description: "12% direct corporate rate with complimentary high-speed fibre & express check-in.",
            rewardType: "CORPORATE_BENEFIT",
            pointsCost: 0,
            discountPct: 12,
            minStaysRequired: 1,
            isActive: true,
          },
          {
            organizationId: org.id,
            name: "Winter / Heritage Seasonal Offer",
            description: "Stay 3 nights, pay for 2 during low season when booked directly.",
            rewardType: "SEASONAL_OFFER",
            pointsCost: 300,
            discountPct: 15,
            minStaysRequired: 1,
            validUntil: daysFromNow(90),
            isActive: true,
          },
        ],
      });
    }

    createdOrgs.push({ org, ownerUser, gmUser, receptionUser, crmUser, roomTypes: cfg.roomTypes });
  }

  // 5. Seed Rich Guest CRM, Bookings, Enquiries, Campaigns, Feedback, Comms for all 3 properties
  for (let idx = 0; idx < createdOrgs.length; idx++) {
    const { org, ownerUser, gmUser, receptionUser, crmUser, roomTypes } = createdOrgs[idx];
    const existingGuestCount = await prisma.guest.count({ where: { organizationId: org.id } });
    if (existingGuestCount > 0) continue;

    const guestProfiles =
      idx === 0
        ? [
            { fullName: "Hendrik Pretorius", email: "hendrik.pretorius@example.co.za", phone: "082 555 1011", country: "South Africa", travellerType: "BUSINESS" as const, consent: "OPTED_IN" as const, consentMethod: "Digital Check-In Tablet", vip: true, tags: ["corporate", "wine-lover"], room: roomTypes[3], notes: "Prefers early 07:00 breakfast and quiet courtyard room." },
            { fullName: "Sarah & David Mitchell", email: "sarah.mitchell@example.co.uk", phone: "+44 7700 900412", country: "United Kingdom", travellerType: "COUPLE" as const, consent: "OPTED_IN" as const, consentMethod: "Post-Stay Feedback Form", vip: true, tags: ["international", "garden-route"], room: roomTypes[0], notes: "Visited for 10th wedding anniversary; loves Karoo lamb." },
            { fullName: "Naledi Khumalo", email: "naledi.khumalo@example.co.za", phone: "+27 83 412 8899", country: "South Africa", travellerType: "CORPORATE" as const, consent: "OPTED_IN" as const, consentMethod: "Corporate Retreat Registration", vip: false, tags: ["corporate", "retreat"], room: roomTypes[0], notes: "Books annual leadership retreats for 8–12 executives." },
            { fullName: "Johan & Elsa Basson", email: "johan.basson@example.co.za", phone: "+27 72 338 9041", country: "South Africa", travellerType: "FAMILY" as const, consent: "OPTED_IN" as const, consentMethod: "Check-In Registration Form", vip: false, tags: ["family", "school-holidays"], room: roomTypes[2], notes: "Travels with two children; requires extra towels and child-friendly breakfast." },
            { fullName: "Lukas Weber", email: "lukas.weber@example.de", phone: "+49 170 5549201", country: "Germany", travellerType: "HOLIDAY" as const, consent: "OPTED_IN" as const, consentMethod: "Direct Website Enquiry Form", vip: false, tags: ["international", "safari-route"], room: roomTypes[1], notes: "Enjoys stargazing and ostrich farm tours." },
            { fullName: "Zanele Dlamini", email: "zanele.dlamini@example.co.za", phone: "+27 84 901 2345", country: "South Africa", travellerType: "BUSINESS" as const, consent: "OPTED_IN" as const, consentMethod: "Check-In Registration Form", vip: false, tags: ["repeat-direct"], room: roomTypes[3], notes: "Converted from Booking.com to direct booking after 90-day campaign." },
            { fullName: "Claire Venter", email: "claire.venter@example.co.za", phone: "+27 82 619 4402", country: "South Africa", travellerType: "HOLIDAY" as const, consent: "UNKNOWN" as const, consentMethod: "Historical Booking Import (Unverified)", vip: false, tags: ["lapsed-6m"], room: roomTypes[1], notes: "Imported from legacy spreadsheet — confirm POPIA consent at next check-in." },
            { fullName: "Michael O'Connor", email: "michael.oconnor@example.ie", phone: "+353 87 441 2980", country: "Ireland", travellerType: "SOLO" as const, consent: "OPTED_IN" as const, consentMethod: "Post-Stay Opt-In Checkbox", vip: false, tags: ["lapsed-12m", "international"], room: roomTypes[0], notes: "Stayed 13 months ago; prime candidate for 6-month re-engagement workflow." },
            { fullName: "Fatima Patel", email: "fatima.patel@example.co.za", phone: "+27 82 774 5190", country: "South Africa", travellerType: "FAMILY" as const, consent: "OPTED_OUT" as const, consentMethod: "POPIA Unsubscribe Link", vip: false, tags: ["opted-out"], room: roomTypes[2], notes: "Explicitly opted out of marketing emails — transactional messages only." },
            { fullName: "Bongani Sithole", email: "bongani.sithole@example.co.za", phone: "+27 73 882 1120", country: "South Africa", travellerType: "BUSINESS" as const, consent: "OPTED_IN" as const, consentMethod: "WhatsApp Check-In Opt-In", vip: false, tags: ["whatsapp-active"], room: roomTypes[3], notes: "Responds very quickly on WhatsApp click-to-chat." },
            { fullName: "Rachel Green", email: "rachel.green@example.co.za", phone: "+27 82 310 5541", country: "South Africa", travellerType: "COUPLE" as const, consent: "OPTED_IN" as const, consentMethod: "Direct Website Booking", vip: false, tags: ["first-time"], room: roomTypes[1], notes: "First-time visitor from Cape Town." },
            // Intentional duplicate of Hendrik Pretorius (different phone formatting, same normalised phone) to test duplicate merge!
            { fullName: "H. Pretorius", email: "hendrik.work@example.co.za", phone: "+27 82 555 1011", country: "South Africa", travellerType: "BUSINESS" as const, consent: "OPTED_IN" as const, consentMethod: "Manual Front Desk Entry", vip: false, tags: ["duplicate-candidate"], room: roomTypes[3], notes: "Entered by reception during quick phone booking." },
          ]
        : idx === 1
        ? [
            { fullName: "Kagiso Molefe", email: "kagiso.molefe@example.co.za", phone: "+27 82 901 1144", country: "South Africa", travellerType: "CORPORATE" as const, consent: "OPTED_IN" as const, consentMethod: "Corporate Agreement", vip: true, tags: ["vip", "coastal"], room: roomTypes[0] },
            { fullName: "Emma Lindqvist", email: "emma.lindqvist@example.se", phone: "+46 70 441 2290", country: "Sweden", travellerType: "HOLIDAY" as const, consent: "OPTED_IN" as const, consentMethod: "Check-In Tablet", vip: false, tags: ["international"], room: roomTypes[1] },
            { fullName: "Riaan Coetzee", email: "riaan.coetzee@example.co.za", phone: "+27 83 512 7740", country: "South Africa", travellerType: "BUSINESS" as const, consent: "OPTED_IN" as const, consentMethod: "Direct Email", vip: false, tags: ["repeat"], room: roomTypes[2] },
            { fullName: "Priya Moodley", email: "priya.moodley@example.co.za", phone: "+27 84 220 6619", country: "South Africa", travellerType: "FAMILY" as const, consent: "OPTED_OUT" as const, consentMethod: "Unsubscribe Link", vip: false, tags: ["opted-out"], room: roomTypes[3] },
            { fullName: "Daniel Bothma", email: "daniel.bothma@example.co.za", phone: "+27 72 449 8301", country: "South Africa", travellerType: "COUPLE" as const, consent: "UNKNOWN" as const, consentMethod: "Import", vip: false, tags: ["lapsed-6m"], room: roomTypes[1] },
          ]
        : [
            { fullName: "Amahle Zulu", email: "amahle.zulu@example.co.za", phone: "+27 82 778 3401", country: "South Africa", travellerType: "COUPLE" as const, consent: "OPTED_IN" as const, consentMethod: "Check-In Form", vip: true, tags: ["wine-club"], room: roomTypes[0] },
            { fullName: "Thomas Becker", email: "thomas.becker@example.nl", phone: "+31 6 44129012", country: "Netherlands", travellerType: "HOLIDAY" as const, consent: "OPTED_IN" as const, consentMethod: "Website Form", vip: false, tags: ["winelands"], room: roomTypes[1] },
            { fullName: "Lize-Marie Joubert", email: "lizemarie@example.co.za", phone: "+27 83 662 9014", country: "South Africa", travellerType: "FAMILY" as const, consent: "OPTED_IN" as const, consentMethod: "Check-In Form", vip: false, tags: ["repeat"], room: roomTypes[2] },
            { fullName: "Sibusiso Mkhize", email: "sibusiso.mkhize@example.co.za", phone: "+27 74 119 5822", country: "South Africa", travellerType: "BUSINESS" as const, consent: "UNKNOWN" as const, consentMethod: "Import", vip: false, tags: ["lapsed-6m"], room: roomTypes[0] },
          ];

    const createdGuests = [];
    for (const p of guestProfiles) {
      const g = await prisma.guest.create({
        data: {
          organizationId: org.id,
          fullName: p.fullName,
          email: p.email,
          phone: p.phone,
          normalisedPhone: normalisePhone(p.phone),
          country: p.country,
          preferredRoomType: p.room,
          dietaryRequirements: p.tags.includes("wine-lover") ? "Vegetarian breakfast option" : null,
          specialRequests: "Early check-in where possible",
          travellerType: p.travellerType,
          categoryTags: p.tags,
          isVip: p.vip,
          notes: "notes" in p && p.notes ? p.notes : null,
          marketingConsentStatus: p.consent,
          marketingConsentDate: p.consent !== "UNKNOWN" ? daysAgo(60) : null,
          marketingConsentMethod: p.consentMethod,
        },
      });
      await prisma.consentRecord.create({
        data: {
          organizationId: org.id,
          guestId: g.id,
          channel: "ALL",
          status: p.consent,
          legalBasis:
            p.consent === "OPTED_IN"
              ? "EXPLICIT_CONSENT"
              : p.consent === "OPTED_OUT"
              ? "WITHDRAWN"
              : "UNVERIFIED",
          source: p.consentMethod,
          recordedByUserId: ownerUser.id,
          recordedAt: daysAgo(55),
        },
      });
      createdGuests.push(g);
    }

    // Create realistic multi-channel bookings with transparent attribution
    const bookingsSeed =
      idx === 0
        ? [
            // Hendrik (3 stays: 2 OTA -> converted to Direct GuestLoop!)
            { g: createdGuests[0], ref: "BK-2025-101", ci: daysAgo(410), co: daysAgo(407), room: roomTypes[3], ch: "BOOKING_COM" as const, val: 6300, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            { g: createdGuests[0], ref: "BK-2025-228", ci: daysAgo(215), co: daysAgo(212), room: roomTypes[3], ch: "DIRECT_PHONE" as const, val: 6150, status: "CHECKED_OUT" as const, attr: "INFLUENCED_BY_GUESTLOOP" as const },
            { g: createdGuests[0], ref: "BK-2026-089", ci: daysAgo(25), co: daysAgo(22), room: roomTypes[3], ch: "DIRECT_GUESTLOOP" as const, val: 7200, status: "CHECKED_OUT" as const, attr: "GENERATED_BY_GUESTLOOP" as const },
            // Sarah & David (2 stays)
            { g: createdGuests[1], ref: "BK-2025-402", ci: daysAgo(390), co: daysAgo(386), room: roomTypes[0], ch: "AIRBNB" as const, val: 9600, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            { g: createdGuests[1], ref: "BK-2026-114", ci: daysAgo(85), co: daysAgo(81), room: roomTypes[0], ch: "DIRECT_GUESTLOOP" as const, val: 10800, status: "CHECKED_OUT" as const, attr: "GENERATED_BY_GUESTLOOP" as const },
            // Naledi (2 stays)
            { g: createdGuests[2], ref: "BK-2025-511", ci: daysAgo(260), co: daysAgo(258), room: roomTypes[0], ch: "CORPORATE_ACCOUNT" as const, val: 14000, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            { g: createdGuests[2], ref: "BK-2026-178", ci: daysAgo(42), co: daysAgo(39), room: roomTypes[0], ch: "CORPORATE_ACCOUNT" as const, val: 16200, status: "CHECKED_OUT" as const, attr: "INFLUENCED_BY_GUESTLOOP" as const },
            // Johan & Elsa (1 stay, 210 days ago -> 6-month lapsed!)
            { g: createdGuests[3], ref: "BK-2025-601", ci: daysAgo(210), co: daysAgo(207), room: roomTypes[2], ch: "LEKKESLAAP" as const, val: 6900, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            // Lukas (1 stay, 120 days ago -> 90-day returning campaign)
            { g: createdGuests[4], ref: "BK-2025-710", ci: daysAgo(120), co: daysAgo(116), room: roomTypes[1], ch: "EXPEDIA" as const, val: 8400, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            // Zanele (2 stays -> converted from Booking.com)
            { g: createdGuests[5], ref: "BK-2025-822", ci: daysAgo(195), co: daysAgo(193), room: roomTypes[3], ch: "BOOKING_COM" as const, val: 4200, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            { g: createdGuests[5], ref: "BK-2026-205", ci: daysAgo(15), co: daysAgo(13), room: roomTypes[3], ch: "DIRECT_GUESTLOOP" as const, val: 4600, status: "CHECKED_OUT" as const, attr: "GENERATED_BY_GUESTLOOP" as const },
            // Claire (1 stay, 205 days ago, UNKNOWN consent)
            { g: createdGuests[6], ref: "BK-2025-904", ci: daysAgo(205), co: daysAgo(202), room: roomTypes[1], ch: "BOOKING_COM" as const, val: 5400, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            // Michael (1 stay, 380 days ago -> 12-month lapsed!)
            { g: createdGuests[7], ref: "BK-2025-099", ci: daysAgo(380), co: daysAgo(376), room: roomTypes[0], ch: "DIRECT_WEBSITE" as const, val: 9200, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            // Fatima (1 stay, OPTED_OUT)
            { g: createdGuests[8], ref: "BK-2026-301", ci: daysAgo(95), co: daysAgo(92), room: roomTypes[2], ch: "LEKKESLAAP" as const, val: 6750, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            // Bongani (2 stays, recent checkout 5 days ago)
            { g: createdGuests[9], ref: "BK-2026-118", ci: daysAgo(105), co: daysAgo(103), room: roomTypes[3], ch: "DIRECT_PHONE" as const, val: 4400, status: "CHECKED_OUT" as const, attr: "INFLUENCED_BY_GUESTLOOP" as const },
            { g: createdGuests[9], ref: "BK-2026-412", ci: daysAgo(8), co: daysAgo(5), room: roomTypes[3], ch: "DIRECT_GUESTLOOP" as const, val: 4800, status: "CHECKED_OUT" as const, attr: "GENERATED_BY_GUESTLOOP" as const },
            // Rachel (First-time upcoming stay)
            { g: createdGuests[10], ref: "BK-2026-509", ci: daysFromNow(12), co: daysFromNow(15), room: roomTypes[1], ch: "DIRECT_WEBSITE" as const, val: 5850, status: "CONFIRMED" as const, attr: "UNATTRIBUTED" as const },
          ]
        : idx === 1
        ? [
            { g: createdGuests[0], ref: "UO-2025-101", ci: daysAgo(290), co: daysAgo(287), room: roomTypes[0], ch: "BOOKING_COM" as const, val: 11400, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            { g: createdGuests[0], ref: "UO-2026-102", ci: daysAgo(35), co: daysAgo(32), room: roomTypes[0], ch: "DIRECT_GUESTLOOP" as const, val: 12900, status: "CHECKED_OUT" as const, attr: "GENERATED_BY_GUESTLOOP" as const },
            { g: createdGuests[1], ref: "UO-2026-045", ci: daysAgo(98), co: daysAgo(94), room: roomTypes[1], ch: "EXPEDIA" as const, val: 12400, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            { g: createdGuests[2], ref: "UO-2026-088", ci: daysAgo(190), co: daysAgo(188), room: roomTypes[2], ch: "DIRECT_GUESTLOOP" as const, val: 7800, status: "CHECKED_OUT" as const, attr: "INFLUENCED_BY_GUESTLOOP" as const },
            { g: createdGuests[3], ref: "UO-2026-120", ci: daysAgo(60), co: daysAgo(57), room: roomTypes[3], ch: "LEKKESLAAP" as const, val: 8100, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
          ]
        : [
            { g: createdGuests[0], ref: "SV-2025-019", ci: daysAgo(220), co: daysAgo(217), room: roomTypes[0], ch: "BOOKING_COM" as const, val: 6600, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            { g: createdGuests[0], ref: "SV-2026-020", ci: daysAgo(20), co: daysAgo(17), room: roomTypes[0], ch: "DIRECT_GUESTLOOP" as const, val: 7400, status: "CHECKED_OUT" as const, attr: "GENERATED_BY_GUESTLOOP" as const },
            { g: createdGuests[1], ref: "SV-2026-033", ci: daysAgo(110), co: daysAgo(107), room: roomTypes[1], ch: "AIRBNB" as const, val: 6900, status: "CHECKED_OUT" as const, attr: "UNATTRIBUTED" as const },
            { g: createdGuests[2], ref: "SV-2026-051", ci: daysAgo(45), co: daysAgo(42), room: roomTypes[2], ch: "DIRECT_PHONE" as const, val: 6300, status: "CHECKED_OUT" as const, attr: "INFLUENCED_BY_GUESTLOOP" as const },
          ];

    const savedBookings = [];
    for (const b of bookingsSeed) {
      const nights = Math.max(1, Math.round((b.co.getTime() - b.ci.getTime()) / (1000 * 60 * 60 * 24)));
      const isOta = ["BOOKING_COM", "AIRBNB", "LEKKESLAAP", "EXPEDIA", "OTHER_OTA"].includes(b.ch);
      const saved = await prisma.booking.create({
        data: {
          organizationId: org.id,
          guestId: b.g.id,
          bookingReference: b.ref,
          checkInDate: b.ci,
          checkOutDate: b.co,
          nights,
          accommodationType: b.room,
          bookingChannel: b.ch,
          totalValueZar: b.val,
          otaCommissionPct: isOta ? Number(org.defaultOtaCommissionPct) : 0,
          status: b.status,
          attributionType: b.attr,
        },
      });
      savedBookings.push({ ...b, id: saved.id, nights });
    }

    // Recalculate guest aggregates & loyalty points
    for (const g of createdGuests) {
      const gBookings = savedBookings.filter((b) => b.g.id === g.id);
      const totalStays = gBookings.length;
      const totalNights = gBookings.reduce((s, x) => s + x.nights, 0);
      const totalSpendZar = gBookings.reduce((s, x) => s + x.val, 0);
      const firstStayDate = gBookings[0]?.ci ?? null;
      const lastB = gBookings[gBookings.length - 1];

      await prisma.guest.update({
        where: { id: g.id },
        data: {
          totalStays,
          totalNights,
          totalSpendZar,
          firstStayDate,
          lastStayDate: lastB?.ci ?? null,
          lastCheckoutDate: lastB?.co ?? null,
        },
      });

      for (const bk of gBookings) {
        await awardStayLoyaltyPoints(org.id, g.id, bk.id, bk.val, bk.ref);
      }
    }

    // Campaigns & Segment campaigns
    const segReturning = await prisma.segment.findFirst({
      where: { organizationId: org.id, slug: "returning-guests" },
    });
    const segLapsed6m = await prisma.segment.findFirst({
      where: { organizationId: org.id, slug: "lapsed-6-months" },
    });

    const camp1 = await prisma.campaign.create({
      data: {
        organizationId: org.id,
        segmentId: segReturning?.id ?? null,
        name: "Autumn Direct Returning Guest Invitation",
        channel: "EMAIL",
        subject: "Return directly to {{property_name}} & enjoy 10% off",
        body: "Dear {{guest_name}}, thank you for being one of our cherished returning guests. Book direct this season to enjoy 10% off and complimentary late check-out.",
        status: "COMPLETED",
        scheduledAt: daysAgo(48),
        startedAt: daysAgo(48),
        completedAt: daysAgo(48),
        totalRecipients: 5,
        sentCount: 5,
        deliveredCount: 5,
        openedCount: 4,
        clickedCount: 3,
        respondedCount: 2,
        failedCount: 0,
        createdById: crmUser.id,
      },
    });

    await prisma.campaign.create({
      data: {
        organizationId: org.id,
        segmentId: segLapsed6m?.id ?? null,
        name: "6-Month Welcome-Back WhatsApp Check-In",
        channel: "WHATSAPP",
        subject: "We miss hosting you at {{property_name}}",
        body: "Hi {{first_name}}, it has been 6 months since your stay at {{property_name}}! Reply with your preferred dates for a direct returning guest rate.",
        status: "COMPLETED",
        scheduledAt: daysAgo(18),
        startedAt: daysAgo(18),
        completedAt: daysAgo(18),
        totalRecipients: 3,
        sentCount: 3,
        deliveredCount: 3,
        openedCount: 3,
        clickedCount: 2,
        respondedCount: 2,
        failedCount: 0,
        createdById: crmUser.id,
      },
    });

    // Communication Logs (Email & WhatsApp Click-to-Chat + Blocked opt-out audit example)
    await prisma.communicationLog.createMany({
      data: [
        {
          organizationId: org.id,
          guestId: createdGuests[0].id,
          campaignId: camp1.id,
          channel: "EMAIL",
          direction: "OUTBOUND",
          deliveryMode: "SIMULATED_OUTBOX",
          recipientAddress: createdGuests[0].email!,
          subject: `Return directly to ${org.name} & enjoy 10% off`,
          body: `Dear ${createdGuests[0].fullName}, thank you for your continued loyalty. Book directly with us for your upcoming business trip and save 10%.`,
          status: "RESPONDED",
          sentAt: daysAgo(47),
          openedAt: daysAgo(47),
          respondedAt: daysAgo(46),
        },
        {
          organizationId: org.id,
          guestId: createdGuests[0].id,
          channel: "EMAIL",
          direction: "INBOUND",
          deliveryMode: "INTERNAL_SYSTEM",
          recipientAddress: createdGuests[0].email!,
          subject: `Re: Return directly to ${org.name}`,
          body: "Hi team, I will be visiting next month for 3 nights — could you send a direct quote for the Executive Suite?",
          status: "RESPONDED",
          sentAt: daysAgo(46),
          respondedAt: daysAgo(46),
        },
        {
          organizationId: org.id,
          guestId: createdGuests[1].id,
          channel: "WHATSAPP",
          direction: "OUTBOUND",
          deliveryMode: "WHATSAPP_CLICK_TO_CHAT",
          recipientAddress: createdGuests[1].phone!,
          body: `Hi ${createdGuests[1].fullName.split(" ")[0]}, thank you for staying at ${org.name}! Here is your direct booking link for your next Garden Route trip.`,
          clickToChatUrl: `https://wa.me/${normalisePhone(createdGuests[1].phone)?.replace(/\D/g, "")}?text=Hi%20from%20${encodeURIComponent(org.name)}`,
          status: "DELIVERED",
          sentById: crmUser.id,
          sentAt: daysAgo(14),
        },
        {
          organizationId: org.id,
          guestId: createdGuests[8]?.id ?? createdGuests[0].id,
          channel: "EMAIL",
          direction: "OUTBOUND",
          deliveryMode: "INTERNAL_SYSTEM",
          recipientAddress: createdGuests[8]?.email ?? createdGuests[0].email!,
          subject: "Seasonal Special",
          body: "Blocked by POPIA consent guard — guest opted out.",
          status: "BLOCKED_NO_CONSENT",
          errorMessage: "Guest has opted out of marketing communications (POPIA)",
          sentAt: daysAgo(10),
        },
      ],
    });

    // Booking Enquiries (covering all 7 statuses!)
    const confirmedEnquiry = await prisma.bookingEnquiry.create({
      data: {
        organizationId: org.id,
        guestId: createdGuests[0].id,
        campaignId: camp1.id,
        enquiryReference: `ENQ-${new Date().getFullYear()}-1001`,
        requestedCheckIn: daysFromNow(18),
        requestedCheckOut: daysFromNow(21),
        nights: 3,
        numberOfGuests: 2,
        roomPreference: roomTypes[3],
        quotedPriceZar: 6480,
        status: "BOOKING_CONFIRMED",
        assignedToId: gmUser.id,
        attributionType: "GENERATED_BY_GUESTLOOP",
        source: "Autumn Direct Returning Guest Invitation",
        specialRequests: "Early check-in at 11:00 and quiet desk workspace.",
      },
    });

    // Link confirmed booking to the confirmed enquiry
    await prisma.booking.create({
      data: {
        organizationId: org.id,
        guestId: createdGuests[0].id,
        enquiryId: confirmedEnquiry.id,
        bookingReference: `DIR-${new Date().getFullYear()}-881`,
        checkInDate: confirmedEnquiry.requestedCheckIn,
        checkOutDate: confirmedEnquiry.requestedCheckOut,
        nights: 3,
        accommodationType: roomTypes[3],
        bookingChannel: "DIRECT_GUESTLOOP",
        totalValueZar: 6480,
        otaCommissionPct: 0,
        status: "CONFIRMED",
        attributionType: "GENERATED_BY_GUESTLOOP",
        attributionCampaignId: camp1.id,
      },
    });

    await prisma.bookingEnquiry.createMany({
      data: [
        {
          organizationId: org.id,
          guestId: createdGuests[1].id,
          campaignId: camp1.id,
          enquiryReference: `ENQ-${new Date().getFullYear()}-1002`,
          requestedCheckIn: daysFromNow(28),
          requestedCheckOut: daysFromNow(32),
          nights: 4,
          numberOfGuests: 2,
          roomPreference: roomTypes[0],
          quotedPriceZar: 9720,
          status: "AWAITING_CONFIRMATION",
          assignedToId: crmUser.id,
          attributionType: "GENERATED_BY_GUESTLOOP",
          source: "Autumn Direct Returning Guest Invitation",
          specialRequests: "Anniversary sparkling wine on arrival.",
        },
        {
          organizationId: org.id,
          guestId: createdGuests[4].id,
          enquiryReference: `ENQ-${new Date().getFullYear()}-1003`,
          requestedCheckIn: daysFromNow(45),
          requestedCheckOut: daysFromNow(49),
          nights: 4,
          numberOfGuests: 2,
          roomPreference: roomTypes[1],
          quotedPriceZar: 8100,
          status: "QUOTATION_SENT",
          assignedToId: receptionUser.id,
          attributionType: "GENERATED_BY_GUESTLOOP",
          source: "90-Day Returning Guest Workflow",
        },
        {
          organizationId: org.id,
          guestId: createdGuests[2].id,
          enquiryReference: `ENQ-${new Date().getFullYear()}-1004`,
          requestedCheckIn: daysFromNow(55),
          requestedCheckOut: daysFromNow(58),
          nights: 3,
          numberOfGuests: 6,
          roomPreference: roomTypes[0],
          quotedPriceZar: 17500,
          status: "CONTACTED",
          assignedToId: ownerUser.id,
          attributionType: "INFLUENCED_BY_GUESTLOOP",
          source: "Corporate Direct Follow-Up",
        },
        {
          organizationId: org.id,
          guestId: createdGuests[9]?.id ?? createdGuests[0].id,
          enquiryReference: `ENQ-${new Date().getFullYear()}-1005`,
          requestedCheckIn: daysFromNow(10),
          requestedCheckOut: daysFromNow(12),
          nights: 2,
          numberOfGuests: 1,
          roomPreference: roomTypes[3],
          status: "NEW_ENQUIRY",
          assignedToId: receptionUser.id,
          attributionType: "GENERATED_BY_GUESTLOOP",
          source: "WhatsApp Click-to-Chat Reply",
        },
        {
          organizationId: org.id,
          guestId: createdGuests[createdGuests.length - 1].id,
          enquiryReference: `ENQ-${new Date().getFullYear()}-1006`,
          requestedCheckIn: daysAgo(30),
          requestedCheckOut: daysAgo(28),
          nights: 2,
          numberOfGuests: 2,
          roomPreference: roomTypes[1],
          quotedPriceZar: 3600,
          status: "BOOKING_LOST",
          lostReason: "Dates conflicted with local festival; guest rescheduled to next quarter",
          assignedToId: receptionUser.id,
          attributionType: "UNATTRIBUTED",
          source: "Phone Enquiry",
        },
      ],
    });

    // Guest Feedback (including real complaints for AI theme clustering & management follow-up!)
    await prisma.guestFeedback.createMany({
      data: [
        {
          organizationId: org.id,
          guestId: createdGuests[0].id,
          bookingId: savedBookings[savedBookings.length - 1]?.id ?? null,
          rating: 5,
          npsScore: 10,
          title: "Consistently outstanding hospitality",
          comment: "Always spotless, warm welcome, fast Wi-Fi, and the best breakfast in town.",
          categoryTags: ["Cleanliness", "Breakfast", "Wi-Fi"],
          sentiment: "POSITIVE",
          isComplaint: false,
          followUpStatus: "RESOLVED",
        },
        {
          organizationId: org.id,
          guestId: createdGuests[1].id,
          bookingId: savedBookings[0]?.id ?? null,
          rating: 2,
          npsScore: 4,
          title: "Wi-Fi dropped during evening load-shedding",
          comment: "Loved the room, but the Wi-Fi signal went down for 3 hours during load-shedding and we had to wait 20 minutes at check-in.",
          categoryTags: ["Wi-Fi", "Check-In"],
          sentiment: "NEGATIVE",
          isComplaint: true,
          followUpStatus: "IN_PROGRESS",
          assignedToId: gmUser.id,
          managementNotes: "UPS inverter battery upgraded on main router; called guest to apologise and offered 10% return voucher.",
        },
        {
          organizationId: org.id,
          guestId: createdGuests[2]?.id ?? createdGuests[0].id,
          bookingId: savedBookings[Math.min(2, savedBookings.length - 1)]?.id ?? null,
          rating: 5,
          npsScore: 9,
          title: "Unforgettable dinner and stay",
          comment: "Thank you for the handwritten card and dinner recommendation — we will book direct next year!",
          categoryTags: ["Dining", "Hospitality"],
          sentiment: "POSITIVE",
          isComplaint: false,
          followUpStatus: "RESOLVED",
        },
        {
          organizationId: org.id,
          guestId: createdGuests[3]?.id ?? createdGuests[0].id,
          bookingId: savedBookings[0]?.id ?? null,
          rating: 3,
          npsScore: 6,
          title: "Aircon remote needed batteries",
          comment: "Great stay overall, though the room aircon remote had flat batteries and breakfast coffee ran out at 08:45.",
          categoryTags: ["Maintenance", "Breakfast"],
          sentiment: "NEUTRAL",
          isComplaint: true,
          followUpStatus: "PENDING",
          assignedToId: gmUser.id,
        },
      ],
    });

    // Internal Tasks & Notifications
    await prisma.staffTask.createMany({
      data: [
        {
          organizationId: org.id,
          guestId: createdGuests[1].id,
          title: "Send direct quotation follow-up for Anniversary Stay",
          description: "Guest is awaiting confirmation for 4 nights in Luxury Suite.",
          assignedToId: crmUser.id,
          createdById: ownerUser.id,
          priority: "HIGH",
          status: "TODO",
          dueDate: daysFromNow(1),
        },
        {
          organizationId: org.id,
          guestId: createdGuests[3].id,
          title: "Confirm Wi-Fi UPS stability & close guest complaint",
          description: "Follow up with Johan Basson after inverter upgrade.",
          assignedToId: gmUser.id,
          createdById: ownerUser.id,
          priority: "URGENT",
          status: "IN_PROGRESS",
          dueDate: daysAgo(1),
        },
      ],
    });

    await prisma.notification.createMany({
      data: [
        {
          organizationId: org.id,
          type: "NEW_ENQUIRY",
          title: `New Direct Booking Enquiry ENQ-${new Date().getFullYear()}-1005`,
          message: "Returning guest requested 2 nights via WhatsApp Click-to-Chat.",
          link: "/portal/enquiries",
        },
        {
          organizationId: org.id,
          type: "NEGATIVE_FEEDBACK",
          title: "Guest Complaint Alert (3/5)",
          message: "Aircon remote batteries & breakfast coffee replenishment flagged by Zanele Dlamini.",
          link: "/portal/feedback",
        },
      ],
    });

    // Workflow execution history samples
    const wfList = await prisma.workflow.findMany({ where: { organizationId: org.id } });
    const wfPostStay = wfList.find((w) => w.workflowType === "POST_STAY_FOLLOWUP");
    const wf90 = wfList.find((w) => w.workflowType === "RETURNING_GUEST_90_DAY");
    const wfConv = wfList.find((w) => w.workflowType === "DIRECT_BOOKING_CONVERSION");

    if (wfPostStay) {
      await prisma.workflowExecution.create({
        data: {
          organizationId: org.id,
          workflowId: wfPostStay.id,
          guestId: createdGuests[0].id,
          bookingId: savedBookings[2]?.id ?? null,
          status: "COMPLETED",
          scheduledFor: daysAgo(20),
          executedAt: daysAgo(20),
          stepLogs: [
            { step: "CHECKOUT_TRIGGER", timestamp: daysAgo(22).toISOString(), outcome: "OK", detail: "Checkout completed" },
            { step: "CONSENT_CHECK", timestamp: daysAgo(20).toISOString(), outcome: "OK", detail: "POPIA OPTED_IN verified" },
            { step: "DISPATCH_MESSAGE", timestamp: daysAgo(20).toISOString(), outcome: "OK", detail: "Thank-you & feedback request sent" },
          ],
        },
      });
      // Also log an execution where POPIA consent blocked marketing for Fatima Patel
      if (createdGuests[8]) {
        await prisma.workflowExecution.create({
          data: {
            organizationId: org.id,
            workflowId: wfPostStay.id,
            guestId: createdGuests[8].id,
            status: "SKIPPED",
            scheduledFor: daysAgo(12),
            executedAt: daysAgo(12),
            skipReason: "Guest has opted out of marketing communications (POPIA)",
            stepLogs: [
              { step: "CONSENT_CHECK", timestamp: daysAgo(12).toISOString(), outcome: "BLOCKED", detail: "POPIA status is OPTED_OUT — skipped safely" },
            ],
          },
        });
      }
    }

    if (wf90 && createdGuests[4]) {
      await scheduleWorkflowExecution({
        organizationId: org.id,
        workflowId: wf90.id,
        guestId: createdGuests[4].id,
        scheduledFor: daysFromNow(3),
      });
    }

    if (wfConv) {
      await executeWorkflowRun(
        (
          await scheduleWorkflowExecution({
            organizationId: org.id,
            workflowId: wfConv.id,
            guestId: createdGuests[9]?.id ?? createdGuests[0].id,
            scheduledFor: new Date(),
          })
        ).id
      );
    }
  }

  // 6. Internal GuestLoop Business Expenses for Financial Dashboard
  const existingExpenses = await prisma.businessExpense.count();
  if (existingExpenses === 0) {
    const expenseSeeds = [
      { category: "HOSTING_INFRASTRUCTURE" as const, description: "Self-Hosted Hetzner South Africa/EU VPS & Backup Storage", amountZar: 2450, vendor: "Hetzner Cloud", isRecurring: true, daysAgoVal: 5 },
      { category: "SOFTWARE_TOOLS" as const, description: "Domain, Transactional SMTP Relay & SSL Monitoring", amountZar: 680, vendor: "Mailgun / Cloudflare", isRecurring: true, daysAgoVal: 12 },
      { category: "MARKETING_SALES" as const, description: "Hospitality Trade Show & Western Cape Guesthouse Outreach", amountZar: 4200, vendor: "Cape Hospitality Expo", isRecurring: false, daysAgoVal: 25 },
      { category: "SALARIES_CONTRACTORS" as const, description: "Onboarding & Client Success Support Retainer", amountZar: 8500, vendor: "Internal Operations", isRecurring: true, daysAgoVal: 3 },
      { category: "OFFICE_ADMIN" as const, description: "POPIA Legal Template Review & Compliance Audit", amountZar: 3200, vendor: "Cape Privacy Attorneys", isRecurring: false, daysAgoVal: 40 },
    ];
    for (const e of expenseSeeds) {
      await prisma.businessExpense.create({
        data: {
          category: e.category,
          description: e.description,
          amountZar: e.amountZar,
          vendor: e.vendor,
          isRecurring: e.isRecurring,
          expenseDate: daysAgo(e.daysAgoVal),
          recordedById: superAdmin.id,
        },
      });
    }
  }

  // 7. Sample Consultation Leads from Public Website
  const existingLeads = await prisma.consultationRequest.count();
  if (existingLeads === 0) {
    await prisma.consultationRequest.createMany({
      data: [
        {
          businessName: "Knysna Lagoon Hideaway",
          contactName: "Gavin Petersen",
          email: "gavin@knysnalagoon.demo",
          phone: "+27 82 441 7782",
          propertyType: "GUESTHOUSE",
          roomCount: 9,
          message: "Paying 18% on Booking.com — looking to improve direct repeat guest stays.",
          status: "DEMO_SCHEDULED",
        },
        {
          businessName: "Hoedspruit Bush Camp Lodge",
          contactName: "Elmarie Schoeman",
          email: "elmarie@hoedspruitbush.demo",
          phone: "+27 83 710 4421",
          propertyType: "SAFARI_LODGE",
          roomCount: 14,
          message: "Interested in the Growth package and WhatsApp click-to-chat templates.",
          status: "NEW",
        },
      ],
    });
  }

  // 8. Initial Audit Log Entry
  await prisma.auditLog.create({
    data: {
      actorUserId: superAdmin.id,
      actorEmail: superAdmin.email,
      actorRole: superAdmin.role,
      action: "PLATFORM_DEMO_SEEDED",
      entityType: "Platform",
      details: {
        properties: createdOrgs.map((o) => o.org.name),
        packages: ["STARTER (R2,500)", "GROWTH (R4,500)", "PREMIUM (R7,500)"],
      },
    },
  });

  console.log("Seed completed successfully!");
}

main()
  .catch((e) => {
    console.error("Seed failed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
