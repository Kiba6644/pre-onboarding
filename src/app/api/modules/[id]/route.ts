import { NextRequest, NextResponse } from "next/server";
import { assertRole, getSessionUser } from "@/lib/auth/session";
import { getModuleById, updateModule, deleteModule } from "@/lib/dal/modules";
import { prisma } from "@/lib/db";

export async function GET(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { id } = await context.params;
    const moduleData = await getModuleById(id, user.id);

    if (!moduleData) {
      return NextResponse.json({ error: "Module not found" }, { status: 404 });
    }

    // Tenant isolation: non-SUPER_ADMIN users can only view their own company's modules
    if (user.role !== "SUPER_ADMIN" && user.companyId !== moduleData.companyId) {
      return NextResponse.json({ error: "Access denied to other company module." }, { status: 403 });
    }

    // USER role can only view PUBLISHED modules
    if (user.role === "USER" && moduleData.status !== "PUBLISHED") {
      return NextResponse.json({ error: "Access denied: Module is not published." }, { status: 403 });
    }

    return NextResponse.json({ module: moduleData });
  } catch (error: any) {
    console.error("GET /api/modules/[id] error:", error);
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message?.includes("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to fetch module" },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const { id } = await context.params;

    const existing = await prisma.module.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Module not found" }, { status: 404 });
    }

    // Tenant isolation: ADMIN can only update their own company's module
    if (user.role === "ADMIN" && user.companyId !== existing.companyId) {
      return NextResponse.json({ error: "Access denied to modify other company module." }, { status: 403 });
    }

    const body = await req.json();

    const updated = await updateModule(id, {
      title: body.title,
      description: body.description,
      category: body.category,
      coverUrl: body.coverUrl,
      status: body.status,
      jobTrackIds: body.jobTrackIds,
    });

    if (typeof body.sortOrder === "number") {
      await prisma.moduleTrack.updateMany({
        where: {
          moduleId: id,
          ...(body.jobTrackId ? { jobTrackId: body.jobTrackId } : {}),
        },
        data: { sortOrder: body.sortOrder },
      });
    }

    return NextResponse.json({ module: updated });
  } catch (error: any) {
    console.error("PATCH /api/modules/[id] error:", error);
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message?.includes("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to update module" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  context: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const { id } = await context.params;

    const existing = await prisma.module.findUnique({
      where: { id },
    });

    if (!existing) {
      return NextResponse.json({ error: "Module not found" }, { status: 404 });
    }

    // Tenant isolation: ADMIN can only delete their own company's module
    if (user.role === "ADMIN" && user.companyId !== existing.companyId) {
      return NextResponse.json({ error: "Access denied to delete other company module." }, { status: 403 });
    }

    // Delete module and its track associations safely
    await deleteModule(id);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/modules/[id] error:", error);
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message?.includes("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to delete module" },
      { status: 500 }
    );
  }
}
