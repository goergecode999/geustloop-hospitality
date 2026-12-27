import { handleApiError, requireTenantContext } from "@/lib/auth";
import {
  computeGuesthouseAnalytics,
  generateAnalyticsCsv,
  generateAnalyticsPdfBuffer,
} from "@/lib/analytics";
import { prisma } from "@/lib/prisma";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "reports:export",
      searchParams.get("organizationId")
    );

    const periodParam = searchParams.get("period");
    const period: "monthly" | "quarterly" | "annual" =
      periodParam === "monthly" || periodParam === "quarterly" || periodParam === "annual"
        ? periodParam
        : "annual";

    const fromStr = searchParams.get("from");
    const toStr = searchParams.get("to");
    const format = searchParams.get("format");

    const analytics = await computeGuesthouseAnalytics(organizationId, {
      period,
      from: fromStr ? new Date(fromStr) : undefined,
      to: toStr ? new Date(toStr) : undefined,
    });

    if (format === "csv" || format === "pdf") {
      const org = await prisma.organization.findUnique({ where: { id: organizationId } });
      const propertyName = org?.name || "GuestLoop Property";
      const slug = propertyName.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      const dateStamp = new Date().toISOString().slice(0, 10);

      if (format === "csv") {
        const csv = generateAnalyticsCsv(analytics, propertyName);
        return new Response(csv, {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="guestloop-report-${slug}-${period}-${dateStamp}.csv"`,
          },
        });
      }

      const pdfBuf = generateAnalyticsPdfBuffer(analytics, propertyName);
      return new Response(new Uint8Array(pdfBuf), {
        status: 200,
        headers: {
          "Content-Type": "application/pdf",
          "Content-Disposition": `attachment; filename="guestloop-report-${slug}-${period}-${dateStamp}.pdf"`,
        },
      });
    }

    return Response.json({
      analytics,
      role: user.role,
    });
  } catch (err) {
    return handleApiError(err);
  }
}
