import { prisma } from "./prisma";
import {
  WorkflowType,
  WorkflowTriggerEvent,
  MessageChannel,
  TemplateCategory,
  WorkflowExecutionStatus,
} from "@prisma/client";
import { sendGuestCommunication } from "./communications";
import { enqueueWorkflowJob } from "./queue";
import { buildGuestTemplateVars, renderTemplateString } from "./format";

export interface StepLogEntry {
  step: string;
  timestamp: string;
  outcome: "OK" | "SKIPPED" | "BLOCKED" | "FAILED";
  detail: string;
}

export interface DefaultWorkflowBlueprint {
  slug: string;
  name: string;
  description: string;
  workflowType: WorkflowType;
  triggerEvent: WorkflowTriggerEvent;
  delayDays: number;
  channel: MessageChannel;
  includeLoyaltyBenefit: boolean;
  loyaltyBenefitText?: string;
  preventDuplicateDays: number;
  templateCategory: TemplateCategory;
  defaultSubject: string;
  defaultBody: string;
  whatsappBody: string;
}

export const DEFAULT_WORKFLOW_BLUEPRINTS: DefaultWorkflowBlueprint[] = [
  {
    slug: "post-stay-follow-up",
    name: "Workflow 1: Post-Stay Follow-Up",
    description:
      "Triggered after guest checkout. Waits configured period, checks POPIA communication preferences, sends thank-you message with feedback request and invitation to return.",
    workflowType: "POST_STAY_FOLLOWUP",
    triggerEvent: "CHECKOUT_COMPLETED",
    delayDays: 2,
    channel: "EMAIL",
    includeLoyaltyBenefit: false,
    preventDuplicateDays: 14,
    templateCategory: "POST_STAY",
    defaultSubject: "Thank you for staying at {{property_name}}, {{first_name}}!",
    defaultBody:
      "Dear {{guest_name}},\n\nThank you for choosing {{property_name}} for your recent stay in our {{accommodation_type}}. We truly hope you had a relaxing and memorable visit.\n\nWe would love to hear how your stay went — simply reply to this email with your rating from 1 to 5 and any comments so our team can personally review your feedback.\n\nWhenever you plan your next trip, book directly with us for our best guaranteed rate.\n\nWarm hospitality,\nThe {{property_name}} Team\n\nManage preferences or unsubscribe: {{unsubscribe_url}}",
    whatsappBody:
      "Hi {{first_name}}, thank you for staying at {{property_name}}! We hope you loved the {{accommodation_type}}. Reply with a quick rating (1-5) about your stay, and remember to book direct next time for returning guest perks.",
  },
  {
    slug: "30-day-customer-follow-up",
    name: "Workflow 2: 30-Day Customer Follow-Up",
    description:
      "Triggered 30 days after checkout. Verifies marketing permissions, prepares a personalised follow-up message, schedules delivery, and logs engagement.",
    workflowType: "FOLLOW_UP_30_DAY",
    triggerEvent: "DAYS_AFTER_CHECKOUT",
    delayDays: 30,
    channel: "EMAIL",
    includeLoyaltyBenefit: false,
    preventDuplicateDays: 25,
    templateCategory: "FOLLOW_UP_30",
    defaultSubject: "Thinking of your next escape to {{property_name}}?",
    defaultBody:
      "Hello {{guest_name}},\n\nIt has been a month since your stay at {{property_name}} ({{last_stay_date}}), and we wanted to check in and say hello!\n\nYou currently have {{loyalty_points}} loyalty points saved with us. Whether it is a weekend getaway or a business trip, reply directly to this email to enquire about availability and enjoy direct booking savings.\n\nWarm regards,\n{{property_name}}\n\nUnsubscribe: {{unsubscribe_url}}",
    whatsappBody:
      "Hello {{first_name}}! It's been a month since your visit to {{property_name}}. You have {{loyalty_points}} loyalty points waiting — reply anytime to check direct rates for your next stay.",
  },
  {
    slug: "90-day-returning-guest-campaign",
    name: "Workflow 3: 90-Day Returning Guest Campaign",
    description:
      "Triggered 90 days after checkout. Identifies previous consented guests, sends a personalised returning-guest invitation with an optional loyalty benefit, and tracks enquiries.",
    workflowType: "RETURNING_GUEST_90_DAY",
    triggerEvent: "DAYS_AFTER_CHECKOUT",
    delayDays: 90,
    channel: "EMAIL",
    includeLoyaltyBenefit: true,
    loyaltyBenefitText: "10% Returning Guest Direct Booking Benefit + Complimentary Late Check-Out",
    preventDuplicateDays: 60,
    templateCategory: "RETURNING_90",
    defaultSubject: "A special returning guest invitation from {{property_name}}",
    defaultBody:
      "Dear {{guest_name}},\n\nWe miss hosting you at {{property_name}}! As a valued past guest with {{total_stays}} stay(s) and {{loyalty_points}} loyalty points, we would love to welcome you back.\n\nBook directly with us within the next 30 days and mention your returning guest benefit when enquiring.\n\nSimply reply with your preferred dates and room preference, and our reservations team will prepare a direct quotation right away.\n\nWarmly,\n{{property_name}} Team\n\nUnsubscribe: {{unsubscribe_url}}",
    whatsappBody:
      "Hi {{first_name}}, we'd love to welcome you back to {{property_name}}! Enjoy our returning guest benefit when you book direct. Reply with your preferred dates for a fast personal quote.",
  },
  {
    slug: "six-month-re-engagement",
    name: "Workflow 4: Six-Month Re-Engagement",
    description:
      "Triggered 6 months (180 days) after checkout. Segments inactive guests, verifies marketing consent, dispatches a win-back campaign, and tracks enquiries.",
    workflowType: "REENGAGEMENT_6_MONTH",
    triggerEvent: "DAYS_AFTER_CHECKOUT",
    delayDays: 180,
    channel: "EMAIL",
    includeLoyaltyBenefit: true,
    loyaltyBenefitText: "12% Welcome-Back Loyalty Voucher for Returning Direct Guests",
    preventDuplicateDays: 90,
    templateCategory: "REENGAGEMENT_180",
    defaultSubject: "It has been a while, {{first_name}} — come back to {{property_name}}",
    defaultBody:
      "Dear {{guest_name}},\n\nIt has been six months since we last had the pleasure of welcoming you to {{property_name}}.\n\nYour {{loyalty_points}} loyalty points are still waiting for you! Reply directly with your preferred travel dates to unlock our Welcome-Back Returning Guest rate and avoid third-party booking fees.\n\nBest wishes,\nThe {{property_name}} Team\n\nUnsubscribe: {{unsubscribe_url}}",
    whatsappBody:
      "Hi {{first_name}}, it has been 6 months since your stay at {{property_name}}! Your {{loyalty_points}} loyalty points are still active — reply with your dates for a direct welcome-back offer.",
  },
  {
    slug: "customer-feedback-collection",
    name: "Workflow 5: Customer Feedback & Recovery",
    description:
      "Triggered when a guest completes their stay. Requests structured satisfaction feedback, detects negative experiences, and alerts management for immediate follow-up.",
    workflowType: "CUSTOMER_FEEDBACK",
    triggerEvent: "STAY_COMPLETED",
    delayDays: 1,
    channel: "WHATSAPP",
    includeLoyaltyBenefit: false,
    preventDuplicateDays: 14,
    templateCategory: "FEEDBACK_REQUEST",
    defaultSubject: "How was your stay at {{property_name}}?",
    defaultBody:
      "Hi {{first_name}}, thank you for visiting {{property_name}}! On a scale of 1 to 5, how would you rate your stay in our {{accommodation_type}}? Your feedback helps our management team maintain the highest hospitality standards.",
    whatsappBody:
      "Hi {{first_name}}, thank you for staying at {{property_name}}! How would you rate your stay from 1 to 5? Reply directly with your score and any comments — our General Manager reads every response.",
  },
  {
    slug: "direct-booking-conversion",
    name: "Workflow 6: Direct Booking Conversion",
    description:
      "Triggered when a previous guest expresses interest in returning. Creates a tracked Booking Enquiry, notifies staff, assigns ownership, and tracks conversion to a confirmed direct booking.",
    workflowType: "DIRECT_BOOKING_CONVERSION",
    triggerEvent: "GUEST_INTEREST_EXPRESSED",
    delayDays: 0,
    channel: "WHATSAPP",
    includeLoyaltyBenefit: false,
    preventDuplicateDays: 1,
    templateCategory: "ENQUIRY_RESPONSE",
    defaultSubject: "Your direct stay enquiry at {{property_name}}",
    defaultBody:
      "Dear {{guest_name}},\n\nThank you for your interest in returning to {{property_name}}! A member of our reservations team has received your direct booking enquiry and is preparing a personalised quotation.\n\nWarm regards,\n{{property_name}} Reservations",
    whatsappBody:
      "Hi {{first_name}}, thank you for your direct booking enquiry at {{property_name}}! Our team has logged your request and will send your personalised quote shortly.",
  },
];

export async function ensureDefaultWorkflowsAndTemplates(organizationId: string) {
  const existing = await prisma.workflow.findMany({
    where: { organizationId },
    select: { slug: true },
  });
  const existingSlugs = new Set(existing.map((w) => w.slug));

  for (const bp of DEFAULT_WORKFLOW_BLUEPRINTS) {
    if (existingSlugs.has(bp.slug)) continue;

    const emailTemplate = await prisma.messageTemplate.create({
      data: {
        organizationId,
        name: `${bp.name} (Email)`,
        channel: "EMAIL",
        category: bp.templateCategory,
        subject: bp.defaultSubject,
        body: bp.defaultBody,
        isDefault: true,
        isActive: true,
      },
    });

    await prisma.messageTemplate.create({
      data: {
        organizationId,
        name: `${bp.name} (WhatsApp)`,
        channel: "WHATSAPP",
        category: bp.templateCategory,
        subject: bp.defaultSubject,
        body: bp.whatsappBody,
        isDefault: true,
        isActive: true,
      },
    });

    await prisma.workflow.create({
      data: {
        organizationId,
        name: bp.name,
        slug: bp.slug,
        description: bp.description,
        workflowType: bp.workflowType,
        triggerEvent: bp.triggerEvent,
        delayDays: bp.delayDays,
        channel: bp.channel,
        templateId: emailTemplate.id,
        includeLoyaltyBenefit: bp.includeLoyaltyBenefit,
        loyaltyBenefitText: bp.loyaltyBenefitText || null,
        isActive: true,
        preventDuplicateDays: bp.preventDuplicateDays,
      },
    });
  }
}

export async function scheduleWorkflowExecution(params: {
  organizationId: string;
  workflowId: string;
  guestId: string;
  bookingId?: string | null;
  scheduledFor?: Date;
}) {
  const workflow = await prisma.workflow.findFirst({
    where: { id: params.workflowId, organizationId: params.organizationId },
  });
  if (!workflow) throw new Error("Workflow not found");
  if (!workflow.isActive) {
    return prisma.workflowExecution.create({
      data: {
        organizationId: params.organizationId,
        workflowId: workflow.id,
        guestId: params.guestId,
        bookingId: params.bookingId ?? null,
        status: "PAUSED",
        scheduledFor: params.scheduledFor ?? new Date(),
        skipReason: "Workflow is deactivated",
        stepLogs: [
          {
            step: "PRECHECK",
            timestamp: new Date().toISOString(),
            outcome: "SKIPPED",
            detail: "Workflow is currently deactivated",
          },
        ],
      },
    });
  }

  const scheduledFor =
    params.scheduledFor ??
    new Date(Date.now() + workflow.delayDays * 24 * 60 * 60 * 1000);

  const execution = await prisma.workflowExecution.create({
    data: {
      organizationId: params.organizationId,
      workflowId: workflow.id,
      guestId: params.guestId,
      bookingId: params.bookingId ?? null,
      status: "SCHEDULED",
      scheduledFor,
      stepLogs: [
        {
          step: "SCHEDULED",
          timestamp: new Date().toISOString(),
          outcome: "OK",
          detail: `Queued for ${scheduledFor.toISOString()}`,
        },
      ],
    },
  });

  const delayMs = Math.max(0, scheduledFor.getTime() - Date.now());
  await enqueueWorkflowJob(
    {
      executionId: execution.id,
      organizationId: params.organizationId,
      workflowId: workflow.id,
      guestId: params.guestId,
      bookingId: params.bookingId ?? null,
    },
    delayMs
  );

  return execution;
}

export async function executeWorkflowRun(executionId: string) {
  const execution = await prisma.workflowExecution.findUnique({
    where: { id: executionId },
    include: {
      workflow: { include: { template: true } },
      guest: true,
    },
  });

  if (!execution) throw new Error(`Workflow execution ${executionId} not found`);
  if (execution.status === "COMPLETED") return execution;

  const stepLogs: StepLogEntry[] = Array.isArray(execution.stepLogs)
    ? [...(execution.stepLogs as unknown as StepLogEntry[])]
    : [];
  const pushStep = (
    step: string,
    outcome: StepLogEntry["outcome"],
    detail: string
  ) => {
    stepLogs.push({
      step,
      timestamp: new Date().toISOString(),
      outcome,
      detail,
    });
  };

  const wf = execution.workflow;
  const guest = execution.guest;

  await prisma.workflowExecution.update({
    where: { id: execution.id },
    data: { status: "RUNNING" },
  });

  if (!wf.isActive) {
    pushStep("WORKFLOW_CHECK", "SKIPPED", "Workflow is paused/inactive");
    return prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: "PAUSED",
        executedAt: new Date(),
        skipReason: "Workflow is paused/inactive",
        stepLogs: stepLogs as unknown as object,
      },
    });
  }

  if (!guest || guest.isArchived || guest.anonymisedAt) {
    pushStep("GUEST_CHECK", "SKIPPED", "Guest missing, archived, or anonymised");
    return prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: "SKIPPED",
        executedAt: new Date(),
        skipReason: "Guest unavailable",
        stepLogs: stepLogs as unknown as object,
      },
    });
  }

  // Duplicate message guard
  const dupCutoff = new Date(
    Date.now() - wf.preventDuplicateDays * 24 * 60 * 60 * 1000
  );
  const recentSent = await prisma.communicationLog.findFirst({
    where: {
      organizationId: execution.organizationId,
      guestId: guest.id,
      channel: wf.channel,
      status: { in: ["SENT", "DELIVERED", "OPENED", "CLICKED", "PREPARED_MANUAL"] },
      sentAt: { gte: dupCutoff },
      campaign: { workflowId: wf.id },
    },
  });

  if (recentSent) {
    pushStep(
      "DUPLICATE_GUARD",
      "SKIPPED",
      `Guest already received workflow ${wf.slug} within the last ${wf.preventDuplicateDays} days`
    );
    return prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: "SKIPPED",
        executedAt: new Date(),
        skipReason: `Duplicate guard active (${wf.preventDuplicateDays}d)`,
        stepLogs: stepLogs as unknown as object,
      },
    });
  }

  // Special Workflow 6: Direct Booking Conversion
  if (wf.workflowType === "DIRECT_BOOKING_CONVERSION") {
    const enquiryCount = await prisma.bookingEnquiry.count({
      where: { organizationId: execution.organizationId },
    });
    const enquiryRef = `ENQ-${new Date().getFullYear()}-${String(enquiryCount + 101).padStart(4, "0")}`;

    const staffAssignee = await prisma.user.findFirst({
      where: {
        organizationId: execution.organizationId,
        isActive: true,
        role: { in: ["OWNER", "GENERAL_MANAGER", "CRM_MANAGER", "RECEPTIONIST"] },
      },
      orderBy: { createdAt: "asc" },
    });

    const checkInDefault = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    const checkOutDefault = new Date(Date.now() + 33 * 24 * 60 * 60 * 1000);

    const enquiry = await prisma.bookingEnquiry.create({
      data: {
        organizationId: execution.organizationId,
        guestId: guest.id,
        workflowId: wf.id,
        enquiryReference: enquiryRef,
        requestedCheckIn: checkInDefault,
        requestedCheckOut: checkOutDefault,
        nights: 3,
        numberOfGuests: 2,
        roomPreference: guest.preferredRoomType || "Luxury Suite",
        status: "NEW_ENQUIRY",
        assignedToId: staffAssignee?.id ?? null,
        attributionType: "GENERATED_BY_GUESTLOOP",
        source: `${wf.name} (Automated Conversion)`,
        specialRequests: "Triggered by Direct Booking Conversion workflow",
      },
    });
    pushStep(
      "CREATE_ENQUIRY",
      "OK",
      `Created booking enquiry ${enquiry.enquiryReference} assigned to ${staffAssignee?.fullName || "Unassigned"}`
    );

    await prisma.notification.create({
      data: {
        organizationId: execution.organizationId,
        userId: staffAssignee?.id ?? null,
        type: "NEW_ENQUIRY",
        title: `New Direct Booking Enquiry ${enquiry.enquiryReference}`,
        message: `${guest.fullName} expressed interest in returning via ${wf.name}.`,
        link: "/portal/enquiries",
      },
    });

    await prisma.staffTask.create({
      data: {
        organizationId: execution.organizationId,
        guestId: guest.id,
        enquiryId: enquiry.id,
        title: `Follow up direct booking enquiry ${enquiry.enquiryReference}`,
        description: `Contact ${guest.fullName} with availability and a direct quotation for ${guest.preferredRoomType || "their preferred room"}.`,
        assignedToId: staffAssignee?.id ?? null,
        priority: "HIGH",
        status: "TODO",
        dueDate: new Date(Date.now() + 24 * 60 * 60 * 1000),
      },
    });
    pushStep("NOTIFY_AND_ASSIGN", "OK", "Created notification and staff follow-up task");

    await prisma.workflow.update({
      where: { id: wf.id },
      data: { lastRunAt: new Date() },
    });

    return prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: "COMPLETED",
        executedAt: new Date(),
        stepLogs: stepLogs as unknown as object,
      },
    });
  }

  // Standard communication workflows (1, 2, 3, 4, 5)
  const org = await prisma.organization.findUnique({
    where: { id: execution.organizationId },
    select: { name: true },
  });

  const loyaltySuffix =
    wf.includeLoyaltyBenefit && wf.loyaltyBenefitText
      ? `\n\nExclusive Returning Guest Benefit: ${wf.loyaltyBenefitText}`
      : "";

  const subject = wf.template?.subject || `${wf.name} — ${org?.name || "GuestLoop"}`;
  const body =
    (wf.template?.body ||
      `Dear {{guest_name}},\n\nWarm greetings from {{property_name}}! We would love to welcome you back soon.`) +
    loyaltySuffix;

  const sendRes = await sendGuestCommunication({
    organizationId: execution.organizationId,
    guestId: guest.id,
    channel: wf.channel,
    subject,
    body,
    workflowRunId: execution.id,
    isMarketing: wf.workflowType !== "CUSTOMER_FEEDBACK",
  });

  if (sendRes.blocked) {
    pushStep(
      "DISPATCH_MESSAGE",
      "BLOCKED",
      sendRes.reason || "Message blocked by consent or kill switch"
    );
    const finalStatus: WorkflowExecutionStatus =
      sendRes.status === "BLOCKED_KILL_SWITCH" ? "PAUSED" : "SKIPPED";
    return prisma.workflowExecution.update({
      where: { id: execution.id },
      data: {
        status: finalStatus,
        executedAt: new Date(),
        skipReason: sendRes.reason,
        stepLogs: stepLogs as unknown as object,
      },
    });
  }

  pushStep(
    "DISPATCH_MESSAGE",
    "OK",
    `Message ${sendRes.status} via ${sendRes.deliveryMode} (logId: ${sendRes.logId})`
  );

  // Create internal follow-up reminder task for Post-Stay / 90-day campaigns
  if (
    wf.workflowType === "POST_STAY_FOLLOWUP" ||
    wf.workflowType === "REENGAGEMENT_6_MONTH"
  ) {
    await prisma.staffTask.create({
      data: {
        organizationId: execution.organizationId,
        guestId: guest.id,
        title: `Review response from ${guest.fullName} (${wf.name})`,
        description: `Automated ${wf.channel} message dispatched via ${sendRes.deliveryMode}. Check for guest reply or feedback.`,
        priority: "MEDIUM",
        status: "TODO",
        dueDate: new Date(Date.now() + 3 * 24 * 60 * 60 * 1000),
      },
    });
    pushStep("FOLLOW_UP_TASK", "OK", "Created staff follow-up task");
  }

  await prisma.workflow.update({
    where: { id: wf.id },
    data: { lastRunAt: new Date() },
  });

  return prisma.workflowExecution.update({
    where: { id: execution.id },
    data: {
      status: "COMPLETED",
      executedAt: new Date(),
      stepLogs: stepLogs as unknown as object,
    },
  });
}

export async function processDueScheduledExecutions(limit = 50): Promise<number> {
  const due = await prisma.workflowExecution.findMany({
    where: {
      status: "SCHEDULED",
      scheduledFor: { lte: new Date() },
    },
    take: limit,
    orderBy: { scheduledFor: "asc" },
  });

  let processed = 0;
  for (const item of due) {
    try {
      await executeWorkflowRun(item.id);
      processed++;
    } catch (err) {
      await prisma.workflowExecution.update({
        where: { id: item.id },
        data: {
          status: "FAILED",
          executedAt: new Date(),
          skipReason: err instanceof Error ? err.message : "Execution error",
        },
      });
    }
  }
  return processed;
}

export async function scanDueCheckoutsAndSchedule(organizationId: string) {
  await ensureDefaultWorkflowsAndTemplates(organizationId);
  const workflows = await prisma.workflow.findMany({
    where: { organizationId, isActive: true },
  });

  const scheduledCountByWorkflow: Record<string, number> = {};

  for (const wf of workflows) {
    if (wf.triggerEvent !== "DAYS_AFTER_CHECKOUT") continue;
    const targetCheckoutDate = new Date(
      Date.now() - wf.delayDays * 24 * 60 * 60 * 1000
    );
    const windowStart = new Date(targetCheckoutDate.getTime() - 7 * 24 * 60 * 60 * 1000);

    const eligibleBookings = await prisma.booking.findMany({
      where: {
        organizationId,
        status: "CHECKED_OUT",
        checkOutDate: { gte: windowStart, lte: targetCheckoutDate },
        guest: {
          isArchived: false,
          anonymisedAt: null,
          mergedIntoGuestId: null,
        },
      },
      take: 25,
    });

    let count = 0;
    for (const b of eligibleBookings) {
      const already = await prisma.workflowExecution.findFirst({
        where: {
          organizationId,
          workflowId: wf.id,
          guestId: b.guestId,
          bookingId: b.id,
        },
      });
      if (!already) {
        await scheduleWorkflowExecution({
          organizationId,
          workflowId: wf.id,
          guestId: b.guestId,
          bookingId: b.id,
          scheduledFor: new Date(),
        });
        count++;
      }
    }
    scheduledCountByWorkflow[wf.name] = count;
  }

  return scheduledCountByWorkflow;
}

export function renderWorkflowPreview(
  body: string,
  guestName: string,
  propertyName: string
) {
  return renderTemplateString(body, {
    guest_name: guestName,
    first_name: guestName.split(" ")[0] || guestName,
    property_name: propertyName,
    last_stay_date: "15 Oct 2026",
    accommodation_type: "Luxury Suite",
    loyalty_points: "450",
    total_stays: "2",
    unsubscribe_url: `${process.env.APP_URL || "http://localhost:3000"}/unsubscribe/sample`,
  });
}
