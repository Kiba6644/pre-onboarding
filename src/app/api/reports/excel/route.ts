import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { generateCandidatesExcel } from "@/lib/services/excelExport";
import { logAudit } from "@/lib/audit";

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
    const candidateIdsParam = req.nextUrl.searchParams.get("candidateIds");
    const candidateIds = candidateIdsParam ? candidateIdsParam.split(",").filter(Boolean) : undefined;

    const excelBuffer = await generateCandidatesExcel(companyId, {
      jobTrackId,
      dateFrom,
      dateTo,
      candidateIds,
    });

    const companySlug = user.company?.slug || "company";
    const timestamp = new Date().toISOString().split("T")[0];
    const filename = `candidates_summary_${companySlug}_${timestamp}.xlsx`;

    await logAudit({
      companyId,
      userId: user.id,
      actorEmail: user.email,
      action: "EXPORT_DATA",
      entityType: "REPORT",
      details: {
        type: "EXCEL_EXPORT",
        jobTrackId: jobTrackId || "ALL",
        candidateCount: candidateIds?.length ?? "ALL",
        dateFrom,
        dateTo,
      },
    });

    return new NextResponse(new Uint8Array(excelBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="${filename}"`,
        "Content-Length": excelBuffer.length.toString(),
      },
    });
  } catch (error: any) {
    console.error("Excel export error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to generate Excel report" },
      { status: 500 }
    );
  }
}
