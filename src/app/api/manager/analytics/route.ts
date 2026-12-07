import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { getManagerAnalytics } from "@/lib/dal/analytics";

export async function GET(req: NextRequest) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const companyId = user.companyId || req.nextUrl.searchParams.get("companyId");

    if (!companyId) {
      return NextResponse.json({ error: "companyId is required." }, { status: 400 });
    }

    const jobTrackId = req.nextUrl.searchParams.get("jobTrackId") || undefined;
    const dateFrom = req.nextUrl.searchParams.get("dateFrom") || undefined;
    const dateTo = req.nextUrl.searchParams.get("dateTo") || undefined;

    const analytics = await getManagerAnalytics(companyId, {
      jobTrackId,
      dateFrom,
      dateTo,
    });

    return NextResponse.json(analytics);
  } catch (error: any) {
    console.error("Manager analytics error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to load manager analytics" },
      { status: 500 }
    );
  }
}
