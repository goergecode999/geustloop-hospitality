import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth";
import { logAudit } from "@/lib/audit";

const expenseSchema = z.object({
  category: z.enum([
    "HOSTING_INFRASTRUCTURE",
    "MARKETING_SALES",
    "SALARIES_CONTRACTORS",
    "SOFTWARE_TOOLS",
    "OFFICE_ADMIN",
    "SUPPORT_OPERATIONS",
    "OTHER",
  ]),
  description: z.string().min(2),
  amountZar: z.coerce.number().positive(),
  expenseDate: z.string(),
  vendor: z.string().optional(),
  isRecurring: z.boolean().default(false),
});

export async function GET() {
  try {
    await requireAdmin("admin:financials");

    const [subscriptions, invoices, expenses] = await Promise.all([
      prisma.clientSubscription.findMany({ include: { plan: true, organization: true } }),
      prisma.clientInvoice.findMany({ include: { organization: true } }),
      prisma.businessExpense.findMany({ orderBy: { expenseDate: "desc" } }),
    ]);

    const activeSubs = subscriptions.filter((s) => s.status === "ACTIVE");
    const mrrZar = activeSubs.reduce(
      (sum, s) => sum + Number(s.customMonthlyFeeZar ?? s.plan.monthlyFeeZar),
      0
    );

    const paidRevenueZar = invoices
      .filter((i) => i.status === "PAID")
      .reduce((sum, i) => sum + Number(i.totalZar), 0);
    const outstandingZar = invoices
      .filter((i) => i.status === "SENT" || i.status === "OVERDUE")
      .reduce((sum, i) => sum + Number(i.totalZar), 0);

    const totalExpensesZar = expenses.reduce((sum, e) => sum + Number(e.amountZar), 0);
    const monthlyRecurringExpensesZar = expenses
      .filter((e) => e.isRecurring)
      .reduce((sum, e) => sum + Number(e.amountZar), 0);

    const monthlyMap = new Map<string, { month: string; revenueZar: number; expensesZar: number; profitZar: number }>();
    const now = new Date();
    for (let i = 5; i >= 0; i--) {
      const d = new Date(now.getFullYear(), now.getMonth() - i, 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      monthlyMap.set(key, { month: key, revenueZar: 0, expensesZar: 0, profitZar: 0 });
    }

    for (const inv of invoices) {
      if (inv.status !== "PAID") continue;
      const key = `${inv.issueDate.getFullYear()}-${String(inv.issueDate.getMonth() + 1).padStart(2, "0")}`;
      const bucket = monthlyMap.get(key);
      if (bucket) bucket.revenueZar += Number(inv.totalZar);
    }
    for (const exp of expenses) {
      const key = `${exp.expenseDate.getFullYear()}-${String(exp.expenseDate.getMonth() + 1).padStart(2, "0")}`;
      const bucket = monthlyMap.get(key);
      if (bucket) bucket.expensesZar += Number(exp.amountZar);
    }

    const monthlyFinancials = Array.from(monthlyMap.values()).map((m) => ({
      ...m,
      revenueZar: Number(m.revenueZar.toFixed(2)),
      expensesZar: Number(m.expensesZar.toFixed(2)),
      profitZar: Number((m.revenueZar - m.expensesZar).toFixed(2)),
    }));

    return Response.json({
      summary: {
        mrrZar: Number(mrrZar.toFixed(2)),
        paidRevenueZar: Number(paidRevenueZar.toFixed(2)),
        outstandingZar: Number(outstandingZar.toFixed(2)),
        totalExpensesZar: Number(totalExpensesZar.toFixed(2)),
        monthlyRecurringExpensesZar: Number(monthlyRecurringExpensesZar.toFixed(2)),
        estimatedMonthlyProfitZar: Number((mrrZar - monthlyRecurringExpensesZar).toFixed(2)),
      },
      monthlyFinancials,
      expenses,
    });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const admin = await requireAdmin("admin:financials");
    const body = expenseSchema.parse(await request.json());

    const expense = await prisma.businessExpense.create({
      data: {
        category: body.category,
        description: body.description,
        amountZar: body.amountZar,
        expenseDate: new Date(body.expenseDate),
        vendor: body.vendor || null,
        isRecurring: body.isRecurring,
        recordedById: admin.id,
      },
    });

    await logAudit({
      actorUserId: admin.id,
      actorEmail: admin.email,
      actorRole: admin.role,
      action: "EXPENSE_RECORDED",
      entityType: "BusinessExpense",
      entityId: expense.id,
      details: { category: expense.category, amountZar: body.amountZar },
    });

    return Response.json({ expense }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
