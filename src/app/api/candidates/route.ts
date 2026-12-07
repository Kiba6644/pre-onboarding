import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { createCandidate, listCandidates } from "@/lib/dal/users";

export async function GET(req: NextRequest) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const companyId = user.companyId || req.nextUrl.searchParams.get("companyId");
    if (!companyId) {
      return NextResponse.json({ error: "companyId is required." }, { status: 400 });
    }

    const search = req.nextUrl.searchParams.get("search") || undefined;
    const jobTrackId = req.nextUrl.searchParams.get("jobTrackId") || undefined;
    const status = req.nextUrl.searchParams.get("status") || undefined;
    const page = parseInt(req.nextUrl.searchParams.get("page") || "1", 10);
    const limit = parseInt(req.nextUrl.searchParams.get("limit") || "20", 10);

    const result = await listCandidates(companyId, {
      search,
      jobTrackId,
      status,
      page,
      limit,
    });

    return NextResponse.json(result);
  } catch (error: any) {
    console.error("List candidates error:", error);
    return NextResponse.json({ error: error.message || "Unauthorized" }, { status: 403 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const body = await req.json();

    const companyId = user.companyId || body.companyId;
    if (!companyId) {
      return NextResponse.json({ error: "companyId is required." }, { status: 400 });
    }

    const { name, email, phone, jobTrackId, candidateId, joiningDate } = body;
    if (!name || !email) {
      return NextResponse.json({ error: "Name and email are required." }, { status: 400 });
    }

    const created = await createCandidate({
      companyId,
      name,
      email,
      phone,
      jobTrackId,
      candidateId,
      joiningDate,
      createdBy: user.email,
    });

    return NextResponse.json({
      success: true,
      candidate: created.user,
      message: "Candidate created and credentials email dispatched.",
    });
  } catch (error: any) {
    console.error("Create candidate error:", error);
    return NextResponse.json({ error: error.message || "Failed to create candidate" }, { status: 400 });
  }
}
