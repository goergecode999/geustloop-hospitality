import { z } from "zod";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import { mergeDuplicateGuests, scanAllDuplicates } from "@/lib/crm";

const mergeSchema = z.object({
  primaryGuestId: z.string().min(1),
  duplicateGuestId: z.string().min(1),
});

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { organizationId } = await requireTenantContext(
      "guests:read",
      searchParams.get("organizationId")
    );

    const duplicatePairs = await scanAllDuplicates(organizationId);
    return Response.json({ duplicatePairs });
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "guests:write",
      searchParams.get("organizationId")
    );
    const body = mergeSchema.parse(await request.json());

    const merged = await mergeDuplicateGuests(
      organizationId,
      body.primaryGuestId,
      body.duplicateGuestId,
      user
    );

    return Response.json({ guest: merged });
  } catch (err) {
    return handleApiError(err);
  }
}
