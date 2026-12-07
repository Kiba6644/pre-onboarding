import { NextRequest, NextResponse } from "next/server";
import { assertAuthenticated } from "@/lib/auth/session";
import { generateCandidateReportHtml } from "@/lib/services/reportGenerator";
import { logAudit } from "@/lib/audit";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ candidateId: string }> }
) {
  try {
    const user = await assertAuthenticated();
    const { candidateId } = await params;

    // Permissions check: Manager/Admin can view any candidate in company; candidate can only view themselves
    const isManagerOrAdmin = ["MANAGER", "ADMIN", "SUPER_ADMIN"].includes(user.role);
    if (!isManagerOrAdmin && user.id !== candidateId) {
      return NextResponse.json({ error: "Unauthorized access to report." }, { status: 403 });
    }

    const companyId = user.companyId || req.nextUrl.searchParams.get("companyId");
    if (!companyId) {
      return NextResponse.json({ error: "companyId is required." }, { status: 400 });
    }

    const htmlContent = await generateCandidateReportHtml(candidateId, companyId, user.email);

    await logAudit({
      companyId,
      userId: candidateId,
      actorEmail: user.email,
      action: "EXPORT_DATA",
      entityType: "REPORT",
      details: {
        type: "CANDIDATE_PDF_HTML_DOSSIER",
        candidateId,
      },
    });

    const isDownload = req.nextUrl.searchParams.get("download") === "true";
    const headers: Record<string, string> = {
      "Content-Type": "text/html; charset=utf-8",
    };

    if (isDownload) {
      headers["Content-Disposition"] = `attachment; filename="candidate_dossier_${candidateId}.html"`;
    }

    return new NextResponse(htmlContent, {
      status: 200,
      headers,
    });
  } catch (error: any) {
    console.error("PDF Report generation error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to generate candidate report" },
      { status: 500 }
    );
  }
}
