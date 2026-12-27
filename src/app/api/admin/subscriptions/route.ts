import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { InvoiceStatus } from "@prisma/client";

const subscriptionActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("CREATE_INVOICE"),
    organizationId: z.string().min(1),
    amountZar: z.coerce.number().min(1).optional(),
    vatRatePct: z.coerce.number().min(0).max(25).default(15),
    dueDays: z.coerce.number().int().min(1).max(90).default(14),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("RECORD_PAYMENT"),
    invoiceId: z.string().min(1),
    paymentMethod: z.string().default("EFT Bank Transfer"),
    notes: z.string().optional(),
  }),
  z.object({
    action: z.literal("UPDATE_PLAN_FEE"),
    planCode: z.enum(["STARTER", "GROWTH", "PREMIUM"]),
    monthlyFeeZar: z.coerce.number().min(100),
    description: z.string().optional(),
  }),
  z.object({
    action: z.literal("UPDATE_INVOICE_STATUS"),
    invoiceId: z.string().min(1),
    status: z.enum(["PAID", "SENT", "OVERDUE", "VOID"]),
  }),
]);

export async function GET() {
  try {
    await requireAdmin("admin:read");

    const [plans, subscriptions, invoices] = await Promise.all([
      prisma.subscriptionPlan.findMany({ orderBy: { monthlyFeeZar: "asc" } }),
      prisma.clientSubscription.findMany({
        include: {
          organization: { select: { id: true, name: true, email: true, status: true, city: true } },
          plan: true,
        },
        orderBy: { createdAt: "desc" },
      }),
      prisma.clientInvoice.findMany({
        include: {
          organization: { select: { id: true, name: true, email: true } },
          subscription: { include: { plan: { select: { name: true, code: true } } } },
        },
        orderBy: { issueDate: "desc" },
      }),
    ]);

    return Response.json({ plans, subscriptions, invoices });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin("admin:financials");
    const body = subscriptionActionSchema.parse(await request.json());

    if (body.action === "CREATE_INVOICE") {
      const sub = await prisma.clientSubscription.findUnique({
        where: { organizationId: body.organizationId },
        include: { plan: true, organization: true },
      });
      if (!sub) {
        return Response.json({ error: "Client subscription not found" }, { status: 404 });
      }

      const count = await prisma.clientInvoice.count();
      const invoiceNumber = `GL-INV-${new Date().getFullYear()}-${String(count + 1001).padStart(4, "0")}`;
      const baseAmount = body.amountZar ?? Number(sub.customMonthlyFeeZar ?? sub.plan.monthlyFeeZar);
      const vatAmountZar = Number(((baseAmount * body.vatRatePct) / 100).toFixed(2));
      const totalZar = Number((baseAmount + vatAmountZar).toFixed(2));
      const issueDate = new Date();
      const dueDate = new Date(Date.now() + body.dueDays * 24 * 60 * 60 * 1000);

      const invoice = await prisma.clientInvoice.create({
        data: {
          organizationId: sub.organizationId,
          subscriptionId: sub.id,
          invoiceNumber,
          issueDate,
          dueDate,
          amountZar: baseAmount,
          vatAmountZar,
          totalZar,
          status: "SENT",
          notes: body.notes || `${sub.plan.name} Monthly Subscription`,
        },
        include: { organization: true },
      });

      await logAudit({
        organizationId: sub.organizationId,
        actorUserId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.role,
        action: "INVOICE_GENERATED",
        entityType: "ClientInvoice",
        entityId: invoice.id,
        details: { invoiceNumber, totalZar },
      });

      return Response.json({ invoice }, { status: 201 });
    }

    if (body.action === "RECORD_PAYMENT") {
      const existing = await prisma.clientInvoice.findUnique({ where: { id: body.invoiceId } });
      if (!existing) {
        return Response.json({ error: "Invoice not found" }, { status: 404 });
      }

      const invoice = await prisma.clientInvoice.update({
        where: { id: body.invoiceId },
        data: {
          status: "PAID",
          paidAt: new Date(),
          paymentMethod: body.paymentMethod,
          notes: body.notes || existing.notes,
        },
      });

      await prisma.clientSubscription.update({
        where: { id: existing.subscriptionId },
        data: { paymentStatus: "PAID", status: "ACTIVE" },
      });

      await logAudit({
        organizationId: existing.organizationId,
        actorUserId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.role,
        action: "INVOICE_PAID",
        entityType: "ClientInvoice",
        entityId: invoice.id,
        details: { invoiceNumber: invoice.invoiceNumber, totalZar: Number(invoice.totalZar), paymentMethod: body.paymentMethod },
      });

      return Response.json({ invoice });
    }

    if (body.action === "UPDATE_PLAN_FEE") {
      const plan = await prisma.subscriptionPlan.update({
        where: { code: body.planCode },
        data: {
          monthlyFeeZar: body.monthlyFeeZar,
          description: body.description ?? undefined,
        },
      });

      await logAudit({
        actorUserId: admin.id,
        actorEmail: admin.email,
        actorRole: admin.role,
        action: "SUBSCRIPTION_PLAN_UPDATED",
        entityType: "SubscriptionPlan",
        entityId: plan.id,
        details: { code: plan.code, monthlyFeeZar: body.monthlyFeeZar },
      });

      return Response.json({ plan });
    }

    const updated = await prisma.clientInvoice.update({
      where: { id: body.invoiceId },
      data: { status: body.status as InvoiceStatus },
    });
    return Response.json({ invoice: updated });
  } catch (err) {
    return handleApiError(err);
  }
}
