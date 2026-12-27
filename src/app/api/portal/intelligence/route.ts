import { prisma } from "@/lib/prisma";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import { generateGuesthouseIntelligence } from "@/lib/ai";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "intelligence:read",
      searchParams.get("organizationId")
    );

    const latest = await prisma.aIInsightSnapshot.findFirst({
      where: { organizationId },
      orderBy: { createdAt: "desc" },
    });

    if (latest) {
      return Response.json({ snapshot: latest });
    }

    const fresh = await generateGuesthouseIntelligence(organizationId);
    return Response.json({ intelligence: fresh });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "intelligence:read",
      searchParams.get("organizationId")
    );

    const intelligence = await generateGuesthouseIntelligence(organizationId);
    return Response.json({ intelligence });
  } catch (err) {
    return handleApiError(err);
  }
}
