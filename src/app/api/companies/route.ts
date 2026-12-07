import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { listAllCompanies, createCompany } from "@/lib/dal/tenant";
import { logAudit } from "@/lib/audit";

export async function GET(req: NextRequest) {
  try {
    await assertRole(["SUPER_ADMIN"]);
    const companies = await listAllCompanies();
    return NextResponse.json({ companies });
  } catch (error: any) {
    return NextResponse.json({ error: error.message || "Unauthorized" }, { status: 403 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await assertRole(["SUPER_ADMIN"]);
    const body = await req.json();
    const { name, slug, branding, settings } = body;

    if (!name || !slug) {
      return NextResponse.json({ error: "Name and URL slug are required." }, { status: 400 });
    }

    const company = await createCompany({
      name,
      slug,
      branding,
      settings,
    });

    await logAudit({
      actorEmail: user.email,
      action: "SETTINGS_CHANGE",
      entityType: "COMPANY",
      entityId: company.id,
      details: { name: company.name, slug: company.slug },
    });

    return NextResponse.json({ success: true, company });
  } catch (error: any) {
    console.error("Create company error:", error);
    return NextResponse.json({ error: error.message || "Failed to create company" }, { status: 400 });
  }
}
