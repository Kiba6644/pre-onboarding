import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { getPendingDocuments } from "@/lib/dal/analytics";

export async function GET(req: NextRequest) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const companyId = user.companyId || req.nextUrl.searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json({ error: "companyId is required." }, { status: 400 });
    }

    const jobTrackId = req.nextUrl.searchParams.get("jobTrackId") || undefined;
    const documentTypeId = req.nextUrl.searchParams.get("documentTypeId") || undefined;
    const search = req.nextUrl.searchParams.get("search") || undefined;
    const status = (req.nextUrl.searchParams.get("status") as any) || "UPLOADED";
    const page = parseInt(req.nextUrl.searchParams.get("page") || "1", 10);
    const limit = parseInt(req.nextUrl.searchParams.get("limit") || "25", 10);

    const result = await getPendingDocuments(companyId, {
      jobTrackId,
      documentTypeId,
      search,
      status,
      page,
      limit,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("List documents error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to list documents" },
      { status: 500 }
    );
  }
}
