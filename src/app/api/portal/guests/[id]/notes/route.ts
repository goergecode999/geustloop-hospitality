import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireTenantContext } from "@/lib/auth";

const noteSchema = z.object({
  content: z.string().min(1).max(2000),
  isPinned: z.boolean().default(false),
});

export async function POST(
  request: Request,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "guests:write",
      searchParams.get("organizationId")
    );
    const { id } = await context.params;
    const body = noteSchema.parse(await request.json());

    const guest = await prisma.guest.findFirst({ where: { id, organizationId } });
    if (!guest) {
      return Response.json({ error: "Guest not found" }, { status: 404 });
    }

    const note = await prisma.guestNote.create({
      data: {
        organizationId,
        guestId: id,
        authorId: user.id,
        authorName: user.fullName,
        content: body.content,
        isPinned: body.isPinned,
      },
    });

    return Response.json({ note }, { status: 201 });
  } catch (err) {
    return handleApiError(err);
  }
}
