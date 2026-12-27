import nodemailer from "nodemailer";
import { prisma } from "./prisma";
import { MessageChannel, CommStatus, DeliveryMode, CommDirection } from "@prisma/client";
import { buildGuestTemplateVars, phoneToWhatsAppDigits, renderTemplateString } from "./format";

export async function isGlobalOutboundMarketingStopped(): Promise<{
  stopped: boolean;
  reason?: string;
}> {
  const setting = await prisma.platformSetting.findUnique({
    where: { key: "GLOBAL_EMERGENCY_MARKETING_STOP" },
  });
  const val = (setting?.value ?? { enabled: false }) as {
    enabled?: boolean;
    reason?: string;
  };
  return { stopped: Boolean(val.enabled), reason: val.reason };
}

export async function isTenantOutboundStopped(organizationId: string): Promise<{
  stopped: boolean;
  reason?: string;
}> {
  const globalCheck = await isGlobalOutboundMarketingStopped();
  if (globalCheck.stopped) {
    return {
      stopped: true,
      reason: `Global emergency stop active: ${globalCheck.reason || "Platform administrator pause"}`,
    };
  }
  const org = await prisma.organization.findUnique({
    where: { id: organizationId },
    select: { outboundMarketingPaused: true, name: true },
  });
  if (org?.outboundMarketingPaused) {
    return {
      stopped: true,
      reason: `Organization (${org.name}) outbound marketing switch is paused`,
    };
  }
  return { stopped: false };
}

export interface SendMessageParams {
  organizationId: string;
  guestId: string;
  channel: MessageChannel;
  subject?: string;
  body: string;
  campaignId?: string | null;
  workflowRunId?: string | null;
  sentById?: string | null;
  isMarketing?: boolean;
  whatsappTemplateName?: string | null;
}

export interface SendMessageResult {
  blocked: boolean;
  reason?: string;
  logId?: string;
  status?: CommStatus;
  deliveryMode?: DeliveryMode;
  clickToChatUrl?: string | null;
}

export async function sendGuestCommunication(
  params: SendMessageParams
): Promise<SendMessageResult> {
  const isMarketing = params.isMarketing !== false;

  const [org, guest] = await Promise.all([
    prisma.organization.findUnique({ where: { id: params.organizationId } }),
    prisma.guest.findFirst({
      where: { id: params.guestId, organizationId: params.organizationId },
    }),
  ]);

  if (!org || !guest) {
    return { blocked: true, reason: "Guest or organization not found" };
  }

  const appUrl = process.env.APP_URL || "http://localhost:3000";
  const vars = buildGuestTemplateVars(guest, org.name, appUrl);
  const renderedSubject = params.subject
    ? renderTemplateString(params.subject, vars)
    : undefined;
  const renderedBody = renderTemplateString(params.body, vars);

  // 1. Check Global & Tenant Emergency Outbound Kill Switch
  if (isMarketing) {
    const killCheck = await isTenantOutboundStopped(params.organizationId);
    if (killCheck.stopped) {
      const log = await prisma.communicationLog.create({
        data: {
          organizationId: params.organizationId,
          guestId: guest.id,
          campaignId: params.campaignId ?? null,
          workflowRunId: params.workflowRunId ?? null,
          channel: params.channel,
          direction: "OUTBOUND",
          deliveryMode: "INTERNAL_SYSTEM",
          recipientAddress:
            params.channel === "EMAIL" ? guest.email || "no-email" : guest.phone || "no-phone",
          subject: renderedSubject,
          body: renderedBody,
          status: "BLOCKED_KILL_SWITCH",
          errorMessage: killCheck.reason,
          sentById: params.sentById ?? null,
        },
      });
      return { blocked: true, reason: killCheck.reason, logId: log.id, status: "BLOCKED_KILL_SWITCH" };
    }

    // 2. POPIA Marketing Consent Check (NEVER auto-send marketing without explicit OPTED_IN)
    if (guest.marketingConsentStatus !== "OPTED_IN") {
      const reason =
        guest.marketingConsentStatus === "OPTED_OUT"
          ? "Guest has opted out of marketing communications (POPIA)"
          : "Guest has not provided verified marketing consent (POPIA status: UNKNOWN)";
      const log = await prisma.communicationLog.create({
        data: {
          organizationId: params.organizationId,
          guestId: guest.id,
          campaignId: params.campaignId ?? null,
          workflowRunId: params.workflowRunId ?? null,
          channel: params.channel,
          direction: "OUTBOUND",
          deliveryMode: "INTERNAL_SYSTEM",
          recipientAddress:
            params.channel === "EMAIL" ? guest.email || "no-email" : guest.phone || "no-phone",
          subject: renderedSubject,
          body: renderedBody,
          status: "BLOCKED_NO_CONSENT",
          errorMessage: reason,
          sentById: params.sentById ?? null,
        },
      });
      return { blocked: true, reason, logId: log.id, status: "BLOCKED_NO_CONSENT" };
    }
  }

  // 3. Email Channel
  if (params.channel === "EMAIL") {
    if (!guest.email) {
      return { blocked: true, reason: "Guest has no email address" };
    }

    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    let deliveryMode: DeliveryMode = "SIMULATED_OUTBOX";
    let status: CommStatus = "DELIVERED";
    let errorMessage: string | null = null;
    let externalId: string | null = null;

    if (smtpConfigured) {
      deliveryMode = "SMTP";
      try {
        const transporter = nodemailer.createTransport({
          host: process.env.SMTP_HOST,
          port: Number(process.env.SMTP_PORT || 587),
          secure: process.env.SMTP_SECURE === "true",
          auth: {
            user: process.env.SMTP_USER,
            pass: process.env.SMTP_PASS,
          },
        });
        const info = await transporter.sendMail({
          from: `"${process.env.SMTP_FROM_NAME || org.name}" <${
            process.env.SMTP_FROM_EMAIL || org.email
          }>`,
          to: guest.email,
          subject: renderedSubject || `Message from ${org.name}`,
          text: renderedBody,
        });
        externalId = info.messageId || null;
        status = "SENT";
      } catch (err) {
        status = "FAILED";
        errorMessage = err instanceof Error ? err.message : "SMTP send failed";
      }
    }

    const log = await prisma.communicationLog.create({
      data: {
        organizationId: params.organizationId,
        guestId: guest.id,
        campaignId: params.campaignId ?? null,
        workflowRunId: params.workflowRunId ?? null,
        channel: "EMAIL",
        direction: "OUTBOUND",
        deliveryMode,
        recipientAddress: guest.email,
        subject: renderedSubject,
        body: renderedBody,
        status,
        errorMessage,
        externalMessageId: externalId,
        sentById: params.sentById ?? null,
      },
    });

    return {
      blocked: status === "FAILED",
      logId: log.id,
      status,
      deliveryMode,
    };
  }

  // 4. WhatsApp Channel (Official Meta Cloud API OR Manual Click-to-Chat Mode)
  if (!guest.phone) {
    return { blocked: true, reason: "Guest has no telephone/WhatsApp number" };
  }

  const hasOfficialWhatsApp = Boolean(
    process.env.WHATSAPP_ACCESS_TOKEN &&
      (org.whatsappPhoneId || process.env.WHATSAPP_PHONE_NUMBER_ID)
  );

  const digits = phoneToWhatsAppDigits(guest.phone);
  const clickToChatUrl = `https://wa.me/${digits}?text=${encodeURIComponent(renderedBody)}`;

  if (hasOfficialWhatsApp) {
    const apiVersion = process.env.WHATSAPP_API_VERSION || "v21.0";
    const phoneId = org.whatsappPhoneId || process.env.WHATSAPP_PHONE_NUMBER_ID;
    let status: CommStatus = "SENT";
    let externalId: string | null = null;
    let errorMessage: string | null = null;

    try {
      const payload = params.whatsappTemplateName
        ? {
            messaging_product: "whatsapp",
            to: digits,
            type: "template",
            template: {
              name: params.whatsappTemplateName,
              language: { code: "en" },
            },
          }
        : {
            messaging_product: "whatsapp",
            to: digits,
            type: "text",
            text: { body: renderedBody },
          };

      const res = await fetch(
        `https://graph.facebook.com/${apiVersion}/${phoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${process.env.WHATSAPP_ACCESS_TOKEN}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify(payload),
        }
      );

      const data = (await res.json()) as { messages?: { id: string }[]; error?: { message: string } };
      if (!res.ok) {
        status = "FAILED";
        errorMessage = data.error?.message || `WhatsApp API error (${res.status})`;
      } else {
        externalId = data.messages?.[0]?.id || null;
        status = "SENT";
      }
    } catch (err) {
      status = "FAILED";
      errorMessage = err instanceof Error ? err.message : "WhatsApp Cloud API network error";
    }

    const log = await prisma.communicationLog.create({
      data: {
        organizationId: params.organizationId,
        guestId: guest.id,
        campaignId: params.campaignId ?? null,
        workflowRunId: params.workflowRunId ?? null,
        channel: "WHATSAPP",
        direction: "OUTBOUND",
        deliveryMode: "WHATSAPP_CLOUD_API",
        recipientAddress: guest.phone,
        subject: renderedSubject,
        body: renderedBody,
        clickToChatUrl,
        status,
        errorMessage,
        externalMessageId: externalId,
        sentById: params.sentById ?? null,
      },
    });

    return {
      blocked: status === "FAILED",
      logId: log.id,
      status,
      deliveryMode: "WHATSAPP_CLOUD_API",
      clickToChatUrl,
    };
  }

  // Official API credentials unavailable -> Manual Click-to-Chat Mode
  const log = await prisma.communicationLog.create({
    data: {
      organizationId: params.organizationId,
      guestId: guest.id,
      campaignId: params.campaignId ?? null,
      workflowRunId: params.workflowRunId ?? null,
      channel: "WHATSAPP",
      direction: "OUTBOUND",
      deliveryMode: "WHATSAPP_CLICK_TO_CHAT",
      recipientAddress: guest.phone,
      subject: renderedSubject,
      body: renderedBody,
      clickToChatUrl,
      status: "PREPARED_MANUAL",
      sentById: params.sentById ?? null,
    },
  });

  return {
    blocked: false,
    logId: log.id,
    status: "PREPARED_MANUAL",
    deliveryMode: "WHATSAPP_CLICK_TO_CHAT",
    clickToChatUrl,
  };
}

export async function logInboundCommunication(params: {
  organizationId: string;
  guestId: string;
  channel: MessageChannel;
  body: string;
  subject?: string;
  campaignId?: string | null;
}) {
  const guest = await prisma.guest.findFirst({
    where: { id: params.guestId, organizationId: params.organizationId },
  });
  if (!guest) throw new Error("Guest not found");

  const log = await prisma.communicationLog.create({
    data: {
      organizationId: params.organizationId,
      guestId: params.guestId,
      campaignId: params.campaignId ?? null,
      channel: params.channel,
      direction: "INBOUND" as CommDirection,
      deliveryMode: "INTERNAL_SYSTEM",
      recipientAddress: params.channel === "EMAIL" ? guest.email || "" : guest.phone || "",
      subject: params.subject,
      body: params.body,
      status: "RESPONDED",
      respondedAt: new Date(),
    },
  });

  if (params.campaignId) {
    await prisma.campaign.update({
      where: { id: params.campaignId },
      data: { respondedCount: { increment: 1 } },
    });
  }

  return log;
}
