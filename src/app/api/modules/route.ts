import { NextRequest, NextResponse } from "next/server";
import { assertRole, getSessionUser } from "@/lib/auth/session";
import { getModulesForTrack, createModule } from "@/lib/dal/modules";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const requestedCompanyId = searchParams.get("companyId");
    const jobTrackId = searchParams.get("jobTrackId") || (user.role === "USER" ? user.jobTrackId : undefined);
    const statusParam = searchParams.get("status") || undefined;

    let targetCompanyId = user.companyId;

    if (user.role === "SUPER_ADMIN") {
      targetCompanyId = requestedCompanyId || user.companyId;
    } else {
      // Non-SUPER_ADMIN cannot query another company's modules
      if (requestedCompanyId && user.companyId && requestedCompanyId !== user.companyId) {
        return NextResponse.json({ error: "Access denied to other company modules." }, { status: 403 });
      }
      targetCompanyId = user.companyId;
    }

    if (!targetCompanyId) {
      return NextResponse.json({ error: "Company ID is required" }, { status: 400 });
    }

    // USER role can only see PUBLISHED modules
    const status = user.role === "USER" ? "PUBLISHED" : statusParam;

    const modules = await getModulesForTrack(targetCompanyId, jobTrackId, user.id, status);

    return NextResponse.json({ modules });
  } catch (error: any) {
    console.error("GET /api/modules error:", error);
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message?.includes("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to fetch modules" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);

    const body = await req.json();
    let companyId = user.companyId;

    if (user.role === "SUPER_ADMIN") {
      companyId = body.companyId || user.companyId;
    } else {
      if (body.companyId && user.companyId && body.companyId !== user.companyId) {
        return NextResponse.json({ error: "Access denied to create module for another company." }, { status: 403 });
      }
      companyId = user.companyId;
    }

    if (!companyId) {
      return NextResponse.json({ error: "Company ID is required" }, { status: 400 });
    }

    if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
      return NextResponse.json({ error: "Title is required" }, { status: 400 });
    }

    if (!body.description || typeof body.description !== "string" || !body.description.trim()) {
      return NextResponse.json({ error: "Description is required" }, { status: 400 });
    }

    const created = await createModule(companyId, {
      title: body.title.trim(),
      description: body.description.trim(),
      category: body.category || "TRAINING_MATERIAL",
      coverUrl: body.coverUrl || null,
      status: body.status || "DRAFT",
      jobTrackIds: Array.isArray(body.jobTrackIds) ? body.jobTrackIds : [],
      lessons: Array.isArray(body.lessons) ? body.lessons : [],
    });

    return NextResponse.json({ module: created }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/modules error:", error);
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message?.includes("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to create module" },
      { status: 500 }
    );
  }
}
