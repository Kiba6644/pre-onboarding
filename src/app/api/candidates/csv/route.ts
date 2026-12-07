import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import {
  validateCandidateCsv,
  commitCandidateCsv,
  generateCsvTemplate,
} from "@/lib/services/csvImport";

export async function GET(req: NextRequest) {
  try {
    await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const csvTemplate = generateCsvTemplate();
    return new NextResponse(csvTemplate, {
      status: 200,
      headers: {
        "Content-Type": "text/csv",
        "Content-Disposition": 'attachment; filename="candidate_bulk_import_template.csv"',
      },
    });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const body = await req.json();
    const { action, csvContent, validRows, companyId: requestedCompanyId } = body;

    const companyId = user.companyId || requestedCompanyId;
    if (!companyId) {
      return NextResponse.json({ error: "companyId is required." }, { status: 400 });
    }

    if (action === "preview") {
      if (!csvContent) {
        return NextResponse.json({ error: "csvContent is required for preview." }, { status: 400 });
      }
      const preview = await validateCandidateCsv(csvContent, companyId);
      return NextResponse.json(preview);
    }

    if (action === "commit") {
      if (!validRows || !Array.isArray(validRows) || validRows.length === 0) {
        return NextResponse.json({ error: "No valid rows provided to commit." }, { status: 400 });
      }
      const result = await commitCandidateCsv(validRows, companyId, user.email);
      return NextResponse.json(result);
    }

    return NextResponse.json({ error: "Invalid action. Use 'preview' or 'commit'." }, { status: 400 });
  } catch (error: any) {
    console.error("CSV bulk route error:", error);
    return NextResponse.json({ error: error.message || "Bulk import failed" }, { status: 400 });
  }
}
