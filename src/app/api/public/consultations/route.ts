import { z } from "zod";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/auth";

const consultationSchema = z.object({
  businessName: z.string().min(2),
  contactName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  propertyType: z
    .enum([
      "GUESTHOUSE",
      "BOUTIQUE_HOTEL",
      "BNB",
      "SAFARI_LODGE",
      "SELF_CATERING",
      "RESORT",
      "CORPORATE_ACCOMMODATION",
    ])
    .default("GUESTHOUSE"),
  roomCount: z.coerce.number().int().min(1).max(1000).optional(),
  message: z.string().max(2000).optional(),
});

export async function POST(request: Request) {
  try {
    const data = consultationSchema.parse(await request.json());
    const lead = await prisma.consultationRequest.create({
      data: {
        businessName: data.businessName,
        contactName: data.contactName,
        email: data.email.trim().toLowerCase(),
        phone: data.phone?.trim() || null,
        propertyType: data.propertyType,
        roomCount: data.roomCount ?? null,
        message: data.message?.trim() || null,
      },
    });
    return Response.json(
      {
        message:
          "Consultation request received! A GuestLoop hospitality specialist will contact you within 1 business day.",
        id: lead.id,
      },
      { status: 201 }
    );
  } catch (err) {
    return handleApiError(err);
  }
}
