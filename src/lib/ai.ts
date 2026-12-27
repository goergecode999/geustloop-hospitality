import { prisma } from "./prisma";

export interface GuestIntelligenceOutput {
  mode: "AI_API" | "RULE_BASED_FALLBACK";
  disclaimer: string;
  monthKey: string;
  summary: string;
  returnCandidates: {
    guestId: string;
    fullName: string;
    email: string | null;
    totalStays: number;
    totalSpendZar: number;
    daysSinceCheckout: number | null;
    returnLikelihoodScore: number;
    segmentLabel: string;
    rationale: string;
  }[];
  inactiveSegments: {
    label: string;
    count: number;
    consentedCount: number;
    recommendedAction: string;
  }[];
  timingRecommendations: {
    bestDayOfWeek: string;
    bestChannel: string;
    rationale: string;
  };
  complaintThemes: {
    theme: string;
    mentions: number;
    severity: "HIGH" | "MEDIUM" | "LOW";
    suggestedFix: string;
  }[];
  feedbackSummary: string;
  communicationSuggestions: {
    guestName: string;
    segment: string;
    suggestedChannel: "EMAIL" | "WHATSAPP";
    suggestedSubject: string;
    suggestedMessage: string;
  }[];
  retentionOpportunities: string[];
}

const DISCLAIMER =
  "All insights are strictly grounded in recorded bookings, guest profiles, feedback, and communication logs. GuestLoop never invents booking records or guarantees future guest behaviour.";

const COMPLAINT_KEYWORDS: Record<string, string[]> = {
  "Wi-Fi & Connectivity": ["wifi", "wi-fi", "internet", "signal", "connection"],
  "Check-In & Reception Speed": ["check-in", "checkin", "wait", "reception", "arrival", "keys"],
  "Breakfast & Dining": ["breakfast", "food", "coffee", "meal", "dining", "kitchen"],
  "Room Maintenance & Housekeeping": ["clean", "ac", "aircon", "geyser", "water", "shower", "noise", "maintenance", "towel"],
  "Parking & Access": ["parking", "gate", "security", "loadshedding", "power", "generator"],
};

function getDaysSince(date: Date | null): number | null {
  if (!date) return null;
  return Math.floor((Date.now() - date.getTime()) / (1000 * 60 * 60 * 24));
}

export async function generateGuesthouseIntelligence(
  organizationId: string
): Promise<GuestIntelligenceOutput> {
  const [org, guests, feedbacks, comms] = await Promise.all([
    prisma.organization.findUnique({ where: { id: organizationId } }),
    prisma.guest.findMany({
      where: {
        organizationId,
        isArchived: false,
        mergedIntoGuestId: null,
        anonymisedAt: null,
      },
      include: { bookings: true },
    }),
    prisma.guestFeedback.findMany({
      where: { organizationId },
      include: { guest: { select: { fullName: true } } },
      orderBy: { createdAt: "desc" },
    }),
    prisma.communicationLog.findMany({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
      take: 200,
    }),
  ]);

  const monthKey = new Date().toISOString().slice(0, 7);

  // 1. Deterministic RFM Return-Likelihood Scoring (strictly from real data)
  const scoredGuests = guests
    .map((g) => {
      const daysSince = getDaysSince(g.lastCheckoutDate);
      // Recency sweet spot: 60–210 days post-stay are prime for seasonal repeat return
      let recencyScore = 10;
      if (daysSince !== null) {
        if (daysSince >= 60 && daysSince <= 210) recencyScore = 40;
        else if (daysSince >= 30 && daysSince < 60) recencyScore = 30;
        else if (daysSince > 210 && daysSince <= 420) recencyScore = 28;
        else recencyScore = 15;
      }

      const frequencyScore = Math.min(35, g.totalStays * 10);
      const monetaryScore = Math.min(20, Math.round(Number(g.totalSpendZar) / 1500));
      const consentBoost = g.marketingConsentStatus === "OPTED_IN" ? 5 : 0;
      const score = Math.min(98, recencyScore + frequencyScore + monetaryScore + consentBoost);

      const segmentLabel =
        g.isVip
          ? "VIP Repeat Guest"
          : g.totalStays >= 3
          ? "Frequent Traveller"
          : g.totalStays === 2
          ? "Returning Guest"
          : daysSince !== null && daysSince >= 180
          ? "6+ Month Inactive"
          : "First-Time Guest";

      const rationale = `${g.totalStays} recorded stay(s), R${Number(
        g.totalSpendZar
      ).toLocaleString("en-ZA")} lifetime spend${
        daysSince !== null ? `, ${daysSince} days since last checkout` : ""
      }${g.marketingConsentStatus === "OPTED_IN" ? ", POPIA marketing opted-in" : ", no marketing opt-in yet"}.`;

      return {
        guestId: g.id,
        fullName: g.fullName,
        email: g.email,
        phone: g.phone,
        totalStays: g.totalStays,
        totalSpendZar: Number(g.totalSpendZar),
        daysSinceCheckout: daysSince,
        returnLikelihoodScore: score,
        segmentLabel,
        rationale,
        consented: g.marketingConsentStatus === "OPTED_IN",
      };
    })
    .sort((a, b) => b.returnLikelihoodScore - a.returnLikelihoodScore);

  // 2. Inactive segment breakdown
  const inactive90 = guests.filter((g) => (getDaysSince(g.lastCheckoutDate) ?? -1) >= 90);
  const inactive180 = guests.filter((g) => (getDaysSince(g.lastCheckoutDate) ?? -1) >= 180);
  const inactive365 = guests.filter((g) => (getDaysSince(g.lastCheckoutDate) ?? -1) >= 365);
  const unconsented = guests.filter((g) => g.marketingConsentStatus === "UNKNOWN");

  const inactiveSegments = [
    {
      label: "Inactive 90–179 Days",
      count: Math.max(0, inactive90.length - inactive180.length),
      consentedCount: inactive90.filter(
        (g) => {
          const d = getDaysSince(g.lastCheckoutDate) ?? -1;
          return d >= 90 && d < 180 && g.marketingConsentStatus === "OPTED_IN";
        }
      ).length,
      recommendedAction: "Enrol eligible guests into Workflow 3 (90-Day Returning Guest Campaign).",
    },
    {
      label: "Inactive 6–12 Months",
      count: Math.max(0, inactive180.length - inactive365.length),
      consentedCount: inactive180.filter(
        (g) => {
          const d = getDaysSince(g.lastCheckoutDate) ?? -1;
          return d >= 180 && d < 365 && g.marketingConsentStatus === "OPTED_IN";
        }
      ).length,
      recommendedAction: "Launch Workflow 4 (Six-Month Re-Engagement) with a returning guest loyalty voucher.",
    },
    {
      label: "Inactive 12+ Months",
      count: inactive365.length,
      consentedCount: inactive365.filter((g) => g.marketingConsentStatus === "OPTED_IN").length,
      recommendedAction: "Send seasonal win-back offer or WhatsApp check-in to consented VIPs.",
    },
    {
      label: "Unverified Consent (POPIA Opportunity)",
      count: unconsented.length,
      consentedCount: 0,
      recommendedAction: "Collect explicit POPIA marketing consent during next check-in or direct booking enquiry.",
    },
  ];

  // 3. Campaign timing recommendation based on actual communication logs
  const dayCounts: Record<string, number> = {};
  const channelResponded: Record<string, { total: number; engaged: number }> = {
    EMAIL: { total: 0, engaged: 0 },
    WHATSAPP: { total: 0, engaged: 0 },
  };

  for (const c of comms) {
    if (c.direction === "OUTBOUND") {
      const ch = channelResponded[c.channel] || { total: 0, engaged: 0 };
      ch.total++;
      if (["OPENED", "CLICKED", "RESPONDED"].includes(c.status)) ch.engaged++;
      channelResponded[c.channel] = ch;
    }
    if (c.status === "RESPONDED" || c.status === "OPENED") {
      const dayName = c.createdAt.toLocaleDateString("en-ZA", { weekday: "long" });
      dayCounts[dayName] = (dayCounts[dayName] || 0) + 1;
    }
  }

  const bestDayOfWeek =
    Object.entries(dayCounts).sort((a, b) => b[1] - a[1])[0]?.[0] || "Thursday";
  const bestChannel =
    (channelResponded.WHATSAPP.engaged / Math.max(1, channelResponded.WHATSAPP.total)) >=
    (channelResponded.EMAIL.engaged / Math.max(1, channelResponded.EMAIL.total))
      ? "WHATSAPP"
      : "EMAIL";

  const timingRecommendations = {
    bestDayOfWeek,
    bestChannel,
    rationale: `Based on ${comms.length} logged communication events, ${bestDayOfWeek} mornings (09:00–11:00 SAST) via ${bestChannel} show the strongest engagement consistency for hospitality travellers.`,
  };

  // 4. Complaint theme detection & feedback summary
  const negativeFeedbacks = feedbacks.filter((f) => f.isComplaint || f.rating <= 3);
  const themeCounts: { theme: string; mentions: number; severity: "HIGH" | "MEDIUM" | "LOW"; suggestedFix: string }[] = [];

  for (const [theme, words] of Object.entries(COMPLAINT_KEYWORDS)) {
    let mentions = 0;
    for (const f of feedbacks) {
      const text = `${f.title || ""} ${f.comment} ${f.categoryTags.join(" ")}`.toLowerCase();
      if (words.some((w) => text.includes(w)) && (f.rating <= 4 || f.isComplaint)) {
        mentions++;
      }
    }
    if (mentions > 0) {
      themeCounts.push({
        theme,
        mentions,
        severity: mentions >= 3 ? "HIGH" : mentions >= 2 ? "MEDIUM" : "LOW",
        suggestedFix:
          theme === "Wi-Fi & Connectivity"
            ? "Audit access point coverage and share backup connectivity guidance during load-shedding."
            : theme === "Breakfast & Dining"
            ? "Review breakfast timing and dietary options with kitchen staff before peak weekends."
            : theme === "Check-In & Reception Speed"
            ? "Enable pre-arrival digital registration and confirm arrival windows via WhatsApp."
            : "Schedule preventative room maintenance inspection prior to weekend check-ins.",
      });
    }
  }

  const avgRating =
    feedbacks.length > 0
      ? (feedbacks.reduce((s, f) => s + f.rating, 0) / feedbacks.length).toFixed(1)
      : "N/A";

  const feedbackSummary =
    feedbacks.length === 0
      ? "No guest feedback records logged yet. Activate Workflow 5 (Customer Feedback) to capture post-stay scores."
      : `Analysed ${feedbacks.length} guest feedback entries with an average rating of ${avgRating}/5. ${negativeFeedbacks.length} complaint(s) flagged for management follow-up (${negativeFeedbacks.filter((f) => f.followUpStatus !== "RESOLVED").length} still open).`;

  // 5. Personalised communication suggestions (strictly for consented guests!)
  const communicationSuggestions = scoredGuests
    .filter((g) => g.consented)
    .slice(0, 4)
    .map((g) => ({
      guestName: g.fullName,
      segment: g.segmentLabel,
      suggestedChannel: (g.daysSinceCheckout !== null && g.daysSinceCheckout >= 180
        ? "EMAIL"
        : "WHATSAPP") as "EMAIL" | "WHATSAPP",
      suggestedSubject: `We would love to welcome you back to ${org?.name || "our property"}, ${g.fullName.split(" ")[0]}`,
      suggestedMessage: `Hi ${g.fullName.split(" ")[0]}, thank you again for your ${g.totalStays} previous stay(s) with ${org?.name || "us"}. Book directly for your upcoming trip to enjoy our returning guest rate without third-party platform fees.`,
    }));

  // 6. Retention opportunities
  const retentionOpportunities: string[] = [];
  if (unconsented.length > 0) {
    retentionOpportunities.push(
      `${unconsented.length} previous guest(s) have UNKNOWN POPIA marketing consent — train reception to capture opt-in at check-in.`
    );
  }
  if (inactive180.length > 0) {
    retentionOpportunities.push(
      `${inactive180.length} guest(s) have not returned in 6+ months — run Workflow 4 (Six-Month Re-Engagement).`
    );
  }
  if (negativeFeedbacks.some((f) => f.followUpStatus !== "RESOLVED")) {
    retentionOpportunities.push(
      `Resolve open guest complaints immediately with a personal manager phone call and recovery voucher.`
    );
  }
  retentionOpportunities.push(
    `Convert repeat OTA guests to direct bookings by promoting your Returning Guest Loyalty Club on check-out receipts.`
  );

  const totalRepeat = guests.filter((g) => g.totalStays >= 2).length;
  const retentionPct = guests.length > 0 ? ((totalRepeat / guests.length) * 100).toFixed(1) : "0.0";

  const deterministicSummary = `Monthly Management Summary (${monthKey}) for ${org?.name || "Property"}: Database holds ${guests.length} active guest profiles with a ${retentionPct}% repeat-guest rate (${totalRepeat} returning guests). ${guests.filter((g) => g.marketingConsentStatus === "OPTED_IN").length} guests hold verified POPIA marketing opt-in. ${negativeFeedbacks.length} complaint(s) require attention. Top opportunity: re-engage ${inactive180.length} six-month lapsed guests and nurture high-scoring repeat travellers via direct booking enquiries.`;

  let finalMode: "AI_API" | "RULE_BASED_FALLBACK" = "RULE_BASED_FALLBACK";
  let finalSummary = deterministicSummary;

  // Optional AI API enhancement if AI_API_KEY is explicitly configured
  if (process.env.AI_API_KEY && process.env.AI_API_KEY.trim().length > 10) {
    try {
      const baseUrl = (process.env.AI_BASE_URL || "https://api.openai.com/v1").replace(/\/$/, "");
      const model = process.env.AI_MODEL || "gpt-4o-mini";
      const resp = await fetch(`${baseUrl}/chat/completions`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${process.env.AI_API_KEY}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          model,
          temperature: 0.3,
          max_tokens: 280,
          messages: [
            {
              role: "system",
              content:
                "You are a hospitality CRM analyst for South African guesthouses. Write a concise 3-sentence executive summary strictly using ONLY the provided facts. Never invent bookings or guarantee guest behaviour.",
            },
            {
              role: "user",
              content: JSON.stringify({
                property: org?.name,
                totalGuests: guests.length,
                returningGuests: totalRepeat,
                retentionPct,
                inactive180: inactive180.length,
                feedbackCount: feedbacks.length,
                avgRating,
                openComplaints: negativeFeedbacks.filter((f) => f.followUpStatus !== "RESOLVED").length,
              }),
            },
          ],
        }),
        signal: AbortSignal.timeout(8000),
      });
      if (resp.ok) {
        const json = (await resp.json()) as {
          choices?: { message?: { content?: string } }[];
        };
        const aiText = json.choices?.[0]?.message?.content?.trim();
        if (aiText) {
          finalMode = "AI_API";
          finalSummary = aiText;
        }
      }
    } catch {
      // Graceful fallback to rule-based summary on any AI API timeout/error
    }
  }

  const snapshotData = {
    organizationId,
    monthKey,
    mode: finalMode,
    summary: finalSummary,
    recommendations: retentionOpportunities as unknown as object,
    complaintThemes: themeCounts as unknown as object,
    timingRecommendations: timingRecommendations as unknown as object,
    returnCandidates: scoredGuests.slice(0, 8).map((g) => ({
      guestId: g.guestId,
      fullName: g.fullName,
      email: g.email,
      totalStays: g.totalStays,
      totalSpendZar: g.totalSpendZar,
      daysSinceCheckout: g.daysSinceCheckout,
      returnLikelihoodScore: g.returnLikelihoodScore,
      segmentLabel: g.segmentLabel,
      rationale: g.rationale,
    })) as unknown as object,
  };

  await prisma.aIInsightSnapshot.create({ data: snapshotData });

  return {
    mode: finalMode,
    disclaimer: DISCLAIMER,
    monthKey,
    summary: finalSummary,
    returnCandidates: scoredGuests.slice(0, 8).map(({ phone: _p, consented: _c, ...rest }) => rest),
    inactiveSegments,
    timingRecommendations,
    complaintThemes: themeCounts,
    feedbackSummary,
    communicationSuggestions,
    retentionOpportunities,
  };
}
