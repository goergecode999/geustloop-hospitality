import { prisma } from "@/lib/prisma";
import { handleApiError, requireAdmin } from "@/lib/auth";
import { generateInvoicePdfBuffer } from "@/lib/analytics";

export async function GET(
  _request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    await requireAdmin("admin:read");
    const { id } = await context.params;

    const invoice = await prisma.clientInvoice.findUnique({
      where: { id },
      include: {
        organization: true,
        subscription: { include: { plan: true } },
      },
    });

    if (!invoice) {
      return Response.json({ error: "Invoice not found" }, { status: 404 });
    }

    const pdf = generateInvoicePdfBuffer({
      invoiceNumber: invoice.invoiceNumber,
      issueDate: invoice.issueDate,
      dueDate: invoice.dueDate,
      status: invoice.status,
      organizationName: invoice.organization.name,
      organizationEmail: invoice.organization.email,
      organizationVat: invoice.organization.vatNumber,
      organizationAddress: [invoice.organization.address, invoice.organization.city, invoice.organization.province]
        .filter(Boolean)
        .join(", "),
      planName: invoice.subscription.plan.name,
      amountZar: Number(invoice.amountZar),
      vatAmountZar: Number(invoice.vatAmountZar),
      totalZar: Number(invoice.totalZar),
      notes: invoice.notes,
    });

    return new Response(new Uint8Array(pdf), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${invoice.invoiceNumber}.pdf"`,
      },
    });
  } catch (err) {
    return handleApiError(err);
  }
}
