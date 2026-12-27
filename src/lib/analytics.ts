import { jsPDF } from "jspdf";
import autoTable from "jspdf-autotable";
import { prisma } from "./prisma";
import { CHANNEL_LABELS } from "./format";

export interface AnalyticsReportData {
  periodLabel: string;
  dateFrom: string;
  dateTo: string;
  kpis: {
    totalPreviousGuests: number;
    newCustomers: number;
    returningCustomers: number;
    marketingConsentedGuests: number;
    engagementRatePct: number;
    campaignDeliveryRatePct: number;
    campaignResponseRatePct: number;
    totalEnquiries: number;
    confirmedDirectBookings: number;
    enquiryConversionRatePct: number;
    repeatBookingRevenueZar: number;
    averageClvZar: number;
    customerRetentionRatePct: number;
    estimatedOtaSavingsZar: number;
  };
  attribution: {
    generatedByGuestLoop: { bookings: number; revenueZar: number; sharePct: number };
    influencedByGuestLoop: { bookings: number; revenueZar: number; sharePct: number };
    unattributed: { bookings: number; revenueZar: number; sharePct: number };
    explanation: string;
  };
  acquisitionChannels: {
    channel: string;
    label: string;
    bookings: number;
    revenueZar: number;
    isDirect: boolean;
  }[];
  monthlySeries: {
    month: string;
    directBookings: number;
    otaBookings: number;
    repeatRevenueZar: number;
    enquiries: number;
  }[];
  campaignPerformance: {
    id: string;
    name: string;
    channel: string;
    status: string;
    sentCount: number;
    deliveredCount: number;
    openedCount: number;
    respondedCount: number;
    attributedBookings: number;
    attributedRevenueZar: number;
  }[];
}

export async function computeGuesthouseAnalytics(
  organizationId: string,
  options?: { from?: Date; to?: Date; period?: "monthly" | "quarterly" | "annual" }
): Promise<AnalyticsReportData> {
  const to = options?.to ?? new Date();
  const period = options?.period ?? "annual";
  const from =
    options?.from ??
    (period === "monthly"
      ? new Date(to.getFullYear(), to.getMonth() - 1, 1)
      : period === "quarterly"
      ? new Date(to.getFullYear(), to.getMonth() - 3, 1)
      : new Date(to.getFullYear() - 1, to.getMonth(), 1));

  const periodLabel =
    period === "monthly"
      ? "Monthly Report"
      : period === "quarterly"
      ? "Quarterly Report"
      : "Annual Report";

  const [org, guests, bookings, enquiries, campaigns, comms] = await Promise.all([
    prisma.organization.findUnique({ where: { id: organizationId } }),
    prisma.guest.findMany({
      where: {
        organizationId,
        isArchived: false,
        mergedIntoGuestId: null,
        anonymisedAt: null,
      },
    }),
    prisma.booking.findMany({
      where: {
        organizationId,
        status: { in: ["CONFIRMED", "CHECKED_IN", "CHECKED_OUT"] },
        checkInDate: { gte: from, lte: to },
      },
      include: {
        guest: { select: { id: true, fullName: true, totalStays: true } },
      },
    }),
    prisma.bookingEnquiry.findMany({
      where: { organizationId, createdAt: { gte: from, lte: to } },
    }),
    prisma.campaign.findMany({
      where: { organizationId, createdAt: { gte: from, lte: to } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.communicationLog.findMany({
      where: { organizationId, createdAt: { gte: from, lte: to } },
    }),
  ]);

  const otaPct = Number(org?.defaultOtaCommissionPct ?? 15);

  const totalPreviousGuests = guests.length;
  const newCustomers = guests.filter((g) => g.totalStays <= 1).length;
  const returningCustomers = guests.filter((g) => g.totalStays >= 2).length;
  const marketingConsentedGuests = guests.filter(
    (g) => g.marketingConsentStatus === "OPTED_IN"
  ).length;

  const outboundSent = comms.filter(
    (c) =>
      c.direction === "OUTBOUND" &&
      ["SENT", "DELIVERED", "OPENED", "CLICKED", "RESPONDED", "PREPARED_MANUAL"].includes(
        c.status
      )
  );
  const outboundDelivered = comms.filter((c) =>
    ["DELIVERED", "OPENED", "CLICKED", "RESPONDED", "PREPARED_MANUAL"].includes(c.status)
  );
  const outboundEngaged = comms.filter((c) =>
    ["OPENED", "CLICKED", "RESPONDED"].includes(c.status)
  );

  const totalEnquiries = enquiries.length;
  const confirmedEnquiries = enquiries.filter(
    (e) => e.status === "BOOKING_CONFIRMED"
  ).length;

  const directChannels = new Set([
    "DIRECT_GUESTLOOP",
    "DIRECT_WEBSITE",
    "DIRECT_PHONE",
    "DIRECT_WALKIN",
    "CORPORATE_ACCOUNT",
  ]);

  const confirmedDirect = bookings.filter((b) => directChannels.has(b.bookingChannel));
  const repeatBookings = bookings.filter(
    (b) => directChannels.has(b.bookingChannel) && b.guest.totalStays >= 2
  );

  const repeatBookingRevenueZar = repeatBookings.reduce(
    (s, b) => s + Number(b.totalValueZar),
    0
  );
  const totalBookingRevenueZar = bookings.reduce(
    (s, b) => s + Number(b.totalValueZar),
    0
  );
  const averageClvZar =
    totalPreviousGuests > 0
      ? guests.reduce((s, g) => s + Number(g.totalSpendZar), 0) / totalPreviousGuests
      : 0;
  const customerRetentionRatePct =
    totalPreviousGuests > 0
      ? Number(((returningCustomers / totalPreviousGuests) * 100).toFixed(1))
      : 0;

  // Transparent OTA Commission Savings = confirmed repeat direct booking value * OTA commission %
  const estimatedOtaSavingsZar = Number(
    ((repeatBookingRevenueZar * otaPct) / 100).toFixed(2)
  );

  // Transparent Revenue Attribution (NEVER claim all returning bookings were generated by GuestLoop!)
  const generatedBookings = bookings.filter(
    (b) => b.attributionType === "GENERATED_BY_GUESTLOOP"
  );
  const influencedBookings = bookings.filter(
    (b) => b.attributionType === "INFLUENCED_BY_GUESTLOOP"
  );
  const unattributedBookings = bookings.filter(
    (b) => b.attributionType === "UNATTRIBUTED"
  );

  const genRev = generatedBookings.reduce((s, b) => s + Number(b.totalValueZar), 0);
  const infRev = influencedBookings.reduce((s, b) => s + Number(b.totalValueZar), 0);
  const unaRev = unattributedBookings.reduce((s, b) => s + Number(b.totalValueZar), 0);
  const revBase = Math.max(totalBookingRevenueZar, 1);

  // Channel breakdown
  const channelMap = new Map<
    string,
    { channel: string; bookings: number; revenueZar: number; isDirect: boolean }
  >();
  for (const b of bookings) {
    const entry = channelMap.get(b.bookingChannel) ?? {
      channel: b.bookingChannel,
      bookings: 0,
      revenueZar: 0,
      isDirect: directChannels.has(b.bookingChannel),
    };
    entry.bookings++;
    entry.revenueZar += Number(b.totalValueZar);
    channelMap.set(b.bookingChannel, entry);
  }

  // Monthly trend series
  const monthBuckets = new Map<
    string,
    {
      month: string;
      directBookings: number;
      otaBookings: number;
      repeatRevenueZar: number;
      enquiries: number;
    }
  >();
  const cursor = new Date(from.getFullYear(), from.getMonth(), 1);
  while (cursor <= to) {
    const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
    monthBuckets.set(key, {
      month: key,
      directBookings: 0,
      otaBookings: 0,
      repeatRevenueZar: 0,
      enquiries: 0,
    });
    cursor.setMonth(cursor.getMonth() + 1);
  }

  for (const b of bookings) {
    const key = `${b.checkInDate.getFullYear()}-${String(
      b.checkInDate.getMonth() + 1
    ).padStart(2, "0")}`;
    const bucket = monthBuckets.get(key);
    if (bucket) {
      if (directChannels.has(b.bookingChannel)) {
        bucket.directBookings++;
        if (b.guest.totalStays >= 2) {
          bucket.repeatRevenueZar += Number(b.totalValueZar);
        }
      } else {
        bucket.otaBookings++;
      }
    }
  }
  for (const e of enquiries) {
    const key = `${e.createdAt.getFullYear()}-${String(
      e.createdAt.getMonth() + 1
    ).padStart(2, "0")}`;
    const bucket = monthBuckets.get(key);
    if (bucket) bucket.enquiries++;
  }

  const campaignPerformance = campaigns.map((c) => {
    const linkedBookings = bookings.filter((b) => b.attributionCampaignId === c.id);
    return {
      id: c.id,
      name: c.name,
      channel: c.channel,
      status: c.status,
      sentCount: c.sentCount,
      deliveredCount: c.deliveredCount,
      openedCount: c.openedCount,
      respondedCount: c.respondedCount,
      attributedBookings: linkedBookings.length,
      attributedRevenueZar: linkedBookings.reduce((s, b) => s + Number(b.totalValueZar), 0),
    };
  });

  return {
    periodLabel,
    dateFrom: from.toISOString().slice(0, 10),
    dateTo: to.toISOString().slice(0, 10),
    kpis: {
      totalPreviousGuests,
      newCustomers,
      returningCustomers,
      marketingConsentedGuests,
      engagementRatePct:
        outboundSent.length > 0
          ? Number(((outboundEngaged.length / outboundSent.length) * 100).toFixed(1))
          : 0,
      campaignDeliveryRatePct:
        outboundSent.length > 0
          ? Number(((outboundDelivered.length / outboundSent.length) * 100).toFixed(1))
          : 100,
      campaignResponseRatePct:
        outboundSent.length > 0
          ? Number(((outboundEngaged.length / outboundSent.length) * 100).toFixed(1))
          : 0,
      totalEnquiries,
      confirmedDirectBookings: confirmedDirect.length,
      enquiryConversionRatePct:
        totalEnquiries > 0
          ? Number(((confirmedEnquiries / totalEnquiries) * 100).toFixed(1))
          : 0,
      repeatBookingRevenueZar: Number(repeatBookingRevenueZar.toFixed(2)),
      averageClvZar: Number(averageClvZar.toFixed(2)),
      customerRetentionRatePct,
      estimatedOtaSavingsZar,
    },
    attribution: {
      generatedByGuestLoop: {
        bookings: generatedBookings.length,
        revenueZar: Number(genRev.toFixed(2)),
        sharePct: Number(((genRev / revBase) * 100).toFixed(1)),
      },
      influencedByGuestLoop: {
        bookings: influencedBookings.length,
        revenueZar: Number(infRev.toFixed(2)),
        sharePct: Number(((infRev / revBase) * 100).toFixed(1)),
      },
      unattributed: {
        bookings: unattributedBookings.length,
        revenueZar: Number(unaRev.toFixed(2)),
        sharePct: Number(((unaRev / revBase) * 100).toFixed(1)),
      },
      explanation:
        "Revenue attribution is strictly separated: 'Generated by GuestLoop' counts confirmed bookings originating directly from tracked GuestLoop campaign/workflow enquiries; 'Influenced' counts returning guest direct bookings preceded by a GuestLoop touchpoint within 90 days; 'Unattributed' counts walk-ins, OTA bookings, and organic repeat bookings without a tracked campaign link.",
    },
    acquisitionChannels: Array.from(channelMap.values())
      .map((c) => ({
        ...c,
        label: CHANNEL_LABELS[c.channel] || c.channel,
        revenueZar: Number(c.revenueZar.toFixed(2)),
      }))
      .sort((a, b) => b.revenueZar - a.revenueZar),
    monthlySeries: Array.from(monthBuckets.values()).map((m) => ({
      ...m,
      repeatRevenueZar: Number(m.repeatRevenueZar.toFixed(2)),
    })),
    campaignPerformance,
  };
}

export function generateAnalyticsCsv(data: AnalyticsReportData, propertyName: string): string {
  const rows: string[][] = [
    ["GuestLoop Hospitality Solutions - Performance & Attribution Report"],
    ["Property", propertyName],
    ["Report Period", data.periodLabel],
    ["Date Range", `${data.dateFrom} to ${data.dateTo}`],
    [],
    ["KEY PERFORMANCE INDICATORS", "Value"],
    ["Total Previous Guests", String(data.kpis.totalPreviousGuests)],
    ["New Customers (1 stay)", String(data.kpis.newCustomers)],
    ["Returning Customers (2+ stays)", String(data.kpis.returningCustomers)],
    ["Marketing Consented Guests (POPIA)", String(data.kpis.marketingConsentedGuests)],
    ["Customer Retention Rate (%)", `${data.kpis.customerRetentionRatePct}%`],
    ["Booking Enquiries Received", String(data.kpis.totalEnquiries)],
    ["Confirmed Direct Bookings", String(data.kpis.confirmedDirectBookings)],
    ["Enquiry Conversion Rate (%)", `${data.kpis.enquiryConversionRatePct}%`],
    ["Repeat Booking Revenue (ZAR)", data.kpis.repeatBookingRevenueZar.toFixed(2)],
    ["Average Customer Lifetime Value (ZAR)", data.kpis.averageClvZar.toFixed(2)],
    ["Estimated 3rd-Party OTA Commission Savings (ZAR)", data.kpis.estimatedOtaSavingsZar.toFixed(2)],
    [],
    ["TRANSPARENT REVENUE ATTRIBUTION", "Bookings", "Revenue (ZAR)", "Share (%)"],
    [
      "Generated Directly by GuestLoop Campaigns",
      String(data.attribution.generatedByGuestLoop.bookings),
      data.attribution.generatedByGuestLoop.revenueZar.toFixed(2),
      `${data.attribution.generatedByGuestLoop.sharePct}%`,
    ],
    [
      "Influenced by GuestLoop Communications",
      String(data.attribution.influencedByGuestLoop.bookings),
      data.attribution.influencedByGuestLoop.revenueZar.toFixed(2),
      `${data.attribution.influencedByGuestLoop.sharePct}%`,
    ],
    [
      "Unattributed (Organic / OTA / Walk-in)",
      String(data.attribution.unattributed.bookings),
      data.attribution.unattributed.revenueZar.toFixed(2),
      `${data.attribution.unattributed.sharePct}%`,
    ],
    [],
    ["ACQUISITION CHANNELS", "Type", "Bookings", "Revenue (ZAR)"],
    ...data.acquisitionChannels.map((c) => [
      c.label,
      c.isDirect ? "Direct" : "Third-Party OTA",
      String(c.bookings),
      c.revenueZar.toFixed(2),
    ]),
    [],
    ["CAMPAIGN PERFORMANCE", "Channel", "Sent", "Delivered", "Responded", "Attributed Bookings", "Attributed Revenue (ZAR)"],
    ...data.campaignPerformance.map((c) => [
      c.name,
      c.channel,
      String(c.sentCount),
      String(c.deliveredCount),
      String(c.respondedCount),
      String(c.attributedBookings),
      c.attributedRevenueZar.toFixed(2),
    ]),
  ];

  return rows
    .map((r) =>
      r
        .map((cell) => `"${String(cell ?? "").replace(/"/g, '""')}"`)
        .join(",")
    )
    .join("\n");
}

export function generateAnalyticsPdfBuffer(
  data: AnalyticsReportData,
  propertyName: string
): Buffer {
  const doc = new jsPDF();
  doc.setFontSize(18);
  doc.setTextColor(26, 75, 58);
  doc.text("GuestLoop Hospitality Solutions", 14, 18);

  doc.setFontSize(11);
  doc.setTextColor(60, 60, 60);
  doc.text(
    `${propertyName} — ${data.periodLabel} (${data.dateFrom} to ${data.dateTo})`,
    14,
    26
  );

  autoTable(doc, {
    startY: 33,
    head: [["Metric", "Value"]],
    body: [
      ["Total Previous Guests", String(data.kpis.totalPreviousGuests)],
      ["New vs Returning Customers", `${data.kpis.newCustomers} New / ${data.kpis.returningCustomers} Returning`],
      ["Customer Retention Rate", `${data.kpis.customerRetentionRatePct}%`],
      ["Campaign Delivery / Engagement Rate", `${data.kpis.campaignDeliveryRatePct}% / ${data.kpis.engagementRatePct}%`],
      ["Direct Booking Enquiries", String(data.kpis.totalEnquiries)],
      ["Confirmed Direct Bookings", String(data.kpis.confirmedDirectBookings)],
      ["Repeat Booking Revenue", `R${data.kpis.repeatBookingRevenueZar.toLocaleString("en-ZA")}`],
      ["Average Customer Lifetime Value", `R${data.kpis.averageClvZar.toLocaleString("en-ZA")}`],
      ["Estimated OTA Commission Savings", `R${data.kpis.estimatedOtaSavingsZar.toLocaleString("en-ZA")}`],
    ],
    headStyles: { fillColor: [26, 75, 58] },
  });

  const nextY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 110;

  doc.setFontSize(12);
  doc.setTextColor(26, 75, 58);
  doc.text("Transparent Revenue Attribution", 14, nextY + 10);

  autoTable(doc, {
    startY: nextY + 14,
    head: [["Attribution Category", "Bookings", "Revenue (ZAR)", "Share"]],
    body: [
      [
        "Generated by GuestLoop Campaigns",
        String(data.attribution.generatedByGuestLoop.bookings),
        `R${data.attribution.generatedByGuestLoop.revenueZar.toLocaleString("en-ZA")}`,
        `${data.attribution.generatedByGuestLoop.sharePct}%`,
      ],
      [
        "Influenced by GuestLoop Touchpoints",
        String(data.attribution.influencedByGuestLoop.bookings),
        `R${data.attribution.influencedByGuestLoop.revenueZar.toLocaleString("en-ZA")}`,
        `${data.attribution.influencedByGuestLoop.sharePct}%`,
      ],
      [
        "Unattributed (Organic / OTA / Walk-in)",
        String(data.attribution.unattributed.bookings),
        `R${data.attribution.unattributed.revenueZar.toLocaleString("en-ZA")}`,
        `${data.attribution.unattributed.sharePct}%`,
      ],
    ],
    headStyles: { fillColor: [194, 125, 70] },
  });

  doc.setFontSize(8);
  doc.setTextColor(100, 100, 100);
  const footY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 170;
  doc.text(data.attribution.explanation, 14, Math.min(footY + 8, 270), { maxWidth: 180 });

  return Buffer.from(doc.output("arraybuffer"));
}

export function generateInvoicePdfBuffer(params: {
  invoiceNumber: string;
  issueDate: Date;
  dueDate: Date;
  status: string;
  organizationName: string;
  organizationEmail: string;
  organizationVat?: string | null;
  organizationAddress?: string | null;
  planName: string;
  amountZar: number;
  vatAmountZar: number;
  totalZar: number;
  notes?: string | null;
}): Buffer {
  const doc = new jsPDF();
  doc.setFontSize(20);
  doc.setTextColor(26, 75, 58);
  doc.text("GuestLoop Hospitality Solutions", 14, 20);

  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  doc.text("Turning One-Time Guests Into Lifelong Customers", 14, 26);
  doc.text("Cape Town, South Africa | billing@guestloop.co.za", 14, 31);

  doc.setFontSize(16);
  doc.setTextColor(18, 24, 32);
  doc.text("TAX INVOICE", 155, 20);

  doc.setFontSize(10);
  doc.setTextColor(50, 50, 50);
  doc.text(`Invoice #: ${params.invoiceNumber}`, 14, 45);
  doc.text(`Issue Date: ${params.issueDate.toISOString().slice(0, 10)}`, 14, 51);
  doc.text(`Due Date: ${params.dueDate.toISOString().slice(0, 10)}`, 14, 57);
  doc.text(`Status: ${params.status}`, 14, 63);

  doc.setFont("helvetica", "bold");
  doc.text("Bill To:", 120, 45);
  doc.setFont("helvetica", "normal");
  doc.text(params.organizationName, 120, 51);
  doc.text(params.organizationEmail, 120, 57);
  if (params.organizationVat) doc.text(params.organizationVat, 120, 63);
  if (params.organizationAddress) doc.text(params.organizationAddress, 120, 69, { maxWidth: 75 });

  autoTable(doc, {
    startY: 82,
    head: [["Description", "Qty", "Unit Price (ZAR)", "Total (ZAR)"]],
    body: [
      [
        `GuestLoop ${params.planName} Monthly Retention Platform Subscription`,
        "1",
        `R${params.amountZar.toLocaleString("en-ZA", { minimumFractionDigits: 2 })}`,
        `R${params.amountZar.toLocaleString("en-ZA", { minimumFractionDigits: 2 })}`,
      ],
    ],
    headStyles: { fillColor: [26, 75, 58] },
  });

  const finalY = (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable?.finalY ?? 115;
  doc.setFontSize(10);
  doc.text(`Subtotal: R${params.amountZar.toLocaleString("en-ZA", { minimumFractionDigits: 2 })}`, 135, finalY + 10);
  doc.text(`VAT (15%): R${params.vatAmountZar.toLocaleString("en-ZA", { minimumFractionDigits: 2 })}`, 135, finalY + 16);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.text(`Total Due: R${params.totalZar.toLocaleString("en-ZA", { minimumFractionDigits: 2 })}`, 135, finalY + 23);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(90, 90, 90);
  const noteText =
    params.notes || "Payment via EFT to GuestLoop Hospitality Solutions (Pty) Ltd. Thank you for partnering with GuestLoop.";
  doc.text(noteText, 14, finalY + 36, { maxWidth: 180 });

  return Buffer.from(doc.output("arraybuffer"));
}
