import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { updateCompany, getCompanyById } from "@/lib/dal/tenant";
import { logAudit } from "@/lib/audit";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const { id } = await params;

    // Tenant check: Admin can only access their own company
    if (user.role === "ADMIN" && user.companyId !== id) {
      return NextResponse.json({ error: "Access denied to other company settings." }, { status: 403 });
    }

    const company = await getCompanyById(id);
    if (!company) {
      return NextResponse.json({ error: "Company not found." }, { status: 404 });
    }

    return NextResponse.json({ company });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 403 });
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const { id } = await params;

    if (user.role === "ADMIN" && user.companyId !== id) {
      return NextResponse.json({ error: "Access denied to modify other company settings." }, { status: 403 });
    }

    const body = await req.json();
    const updated = await updateCompany(id, body);

    await logAudit({
      companyId: id,
      actorEmail: user.email,
      action: "SETTINGS_CHANGE",
      entityType: "COMPANY",
      entityId: id,
      details: body,
    });

    return NextResponse.json({ success: true, company: updated });
  } catch (error: any) {
    console.error("Update company error:", error);
    return NextResponse.json({ error: error.message || "Failed to update company" }, { status: 400 });
  }
}
