import { NextResponse } from "next/server";
import * as XLSX from "xlsx";
import { prisma } from "@/lib/prisma";
import { handleApiError, requireTenantContext } from "@/lib/auth";
import { BulkImportRow, importGuestsBatch } from "@/lib/crm";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const { user, organizationId } = await requireTenantContext(
      "guests:export",
      searchParams.get("organizationId")
    );
    const format = searchParams.get("format") === "xlsx" ? "xlsx" : "csv";

    const guests = await prisma.guest.findMany({
      where: {
        organizationId,
        isArchived: false,
        mergedIntoGuestId: null,
        anonymisedAt: null,
      },
      include: {
        bookings: { orderBy: { checkInDate: "desc" }, take: 1 },
      },
      orderBy: { fullName: "asc" },
    });

    const rows = guests.map((g) => ({
      "Full Name": g.fullName,
      Email: g.email || "",
      Telephone: g.phone || "",
      Country: g.country || "",
      "Traveller Type": g.travellerType,
      "Preferred Room": g.preferredRoomType || "",
      "Total Stays": g.totalStays,
      "Total Nights": g.totalNights,
      "Lifetime Spend (ZAR)": Number(g.totalSpendZar),
      "Loyalty Points": g.loyaltyPoints,
      VIP: g.isVip ? "Yes" : "No",
      "Last Check-In": g.bookings[0]?.checkInDate.toISOString().slice(0, 10) || "",
      "Last Check-Out": g.lastCheckoutDate ? g.lastCheckoutDate.toISOString().slice(0, 10) : "",
      "Last Channel": g.bookings[0]?.bookingChannel || "",
      "Marketing Consent (POPIA)": g.marketingConsentStatus,
      "Consent Method": g.marketingConsentMethod || "",
      Notes: g.notes || "",
    }));

    const ws = XLSX.utils.json_to_sheet(rows);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Guests");

    if (format === "xlsx") {
      const buf = XLSX.write(wb, { type: "buffer", bookType: "xlsx" }) as Buffer;
      return new Response(new Uint8Array(buf), {
        status: 200,
        headers: {
          "Content-Type":
            "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          "Content-Disposition": `attachment; filename="guestloop-guests-${new Date()
            .toISOString()
            .slice(0, 10)}.xlsx"`,
        },
      });
    }

    const csv = XLSX.utils.sheet_to_csv(ws);
    return new Response(csv, {
      status: 200,
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": `attachment; filename="guestloop-guests-${new Date()
          .toISOString()
          .slice(0, 10)}.csv"`,
      },
    });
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

    const contentType = request.headers.get("content-type") || "";
    let rows: BulkImportRow[] = [];

    if (contentType.includes("multipart/form-data")) {
      const formData = await request.formData();
      const file = formData.get("file");
      if (!file || !(file instanceof File)) {
        return NextResponse.json({ error: "CSV or Excel file is required" }, { status: 400 });
      }
      const arrayBuffer = await file.arrayBuffer();
      const wb = XLSX.read(Buffer.from(arrayBuffer), { type: "buffer" });
      const firstSheet = wb.Sheets[wb.SheetNames[0]];
      const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);

      rows = rawJson.map((r) => ({
        fullName: String(r["Full Name"] || r["fullName"] || r["Name"] || r["name"] || ""),
        email: String(r["Email"] || r["email"] || ""),
        phone: String(r["Telephone"] || r["Phone"] || r["phone"] || ""),
        country: String(r["Country"] || r["country"] || ""),
        travellerType: String(r["Traveller Type"] || r["travellerType"] || "HOLIDAY"),
        preferredRoomType: String(r["Preferred Room"] || r["preferredRoomType"] || ""),
        notes: String(r["Notes"] || r["notes"] || ""),
        marketingConsent: String(
          r["Marketing Consent"] || r["marketingConsent"] || r["Consent"] || "UNKNOWN"
        ),
        consentMethod: String(r["Consent Method"] || r["consentMethod"] || "File Import"),
        checkInDate: String(r["Check-In"] || r["checkInDate"] || ""),
        checkOutDate: String(r["Check-Out"] || r["checkOutDate"] || ""),
        accommodationType: String(r["Accommodation Type"] || r["accommodationType"] || ""),
        bookingReference: String(r["Booking Reference"] || r["bookingReference"] || ""),
        bookingChannel: String(r["Booking Channel"] || r["bookingChannel"] || "BOOKING_COM"),
        bookingValueZar: String(r["Booking Value"] || r["bookingValueZar"] || ""),
      }));
    } else {
      const body = (await request.json()) as { rows?: BulkImportRow[]; csvText?: string };
      if (body.csvText) {
        const wb = XLSX.read(body.csvText, { type: "string" });
        const firstSheet = wb.Sheets[wb.SheetNames[0]];
        const rawJson = XLSX.utils.sheet_to_json<Record<string, unknown>>(firstSheet);
        rows = rawJson.map((r) => ({
          fullName: String(r["Full Name"] || r["fullName"] || r["Name"] || ""),
          email: String(r["Email"] || r["email"] || ""),
          phone: String(r["Telephone"] || r["Phone"] || r["phone"] || ""),
          country: String(r["Country"] || r["country"] || ""),
          travellerType: String(r["Traveller Type"] || r["travellerType"] || "HOLIDAY"),
          preferredRoomType: String(r["Preferred Room"] || r["preferredRoomType"] || ""),
          notes: String(r["Notes"] || r["notes"] || ""),
          marketingConsent: String(r["Marketing Consent"] || r["marketingConsent"] || "UNKNOWN"),
          consentMethod: String(r["Consent Method"] || r["consentMethod"] || "CSV Import"),
          checkInDate: String(r["Check-In"] || r["checkInDate"] || ""),
          checkOutDate: String(r["Check-Out"] || r["checkOutDate"] || ""),
          accommodationType: String(r["Accommodation Type"] || r["accommodationType"] || ""),
          bookingReference: String(r["Booking Reference"] || r["bookingReference"] || ""),
          bookingChannel: String(r["Booking Channel"] || r["bookingChannel"] || "BOOKING_COM"),
          bookingValueZar: String(r["Booking Value"] || r["bookingValueZar"] || ""),
        }));
      } else if (Array.isArray(body.rows)) {
        rows = body.rows;
      }
    }

    if (rows.length === 0) {
      return Response.json({ error: "No valid guest rows found to import" }, { status: 400 });
    }

    const result = await importGuestsBatch(organizationId, rows, user);
    return Response.json({ result });
  } catch (err) {
    return handleApiError(err);
  }
}
