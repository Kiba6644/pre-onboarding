import { NextRequest, NextResponse } from "next/server";
import { assertRole, getSessionUser } from "@/lib/auth/session";
import { getLessonById, updateLesson, deleteLesson } from "@/lib/dal/modules";

const VALID_TYPES = ["TEXT", "VIDEO", "PDF"] as const;
const VALID_SOURCES = ["UPLOAD", "EMBED"] as const;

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
    const lesson = await getLessonById(id);

    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    // Tenant isolation
    if (user.role !== "SUPER_ADMIN" && user.companyId !== lesson.module.companyId) {
      return NextResponse.json({ error: "Access denied to other company lesson." }, { status: 403 });
    }

    // Candidates can only view lessons if module is published
    if (user.role === "USER" && lesson.module.status !== "PUBLISHED") {
      return NextResponse.json({ error: "Access denied: Module is not published." }, { status: 403 });
    }

    return NextResponse.json({ lesson });
  } catch (error: any) {
    console.error("GET /api/lessons/[id] error:", error);
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message?.includes("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to fetch lesson" },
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

    const lesson = await getLessonById(id);
    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    // Tenant isolation: ADMIN can only update their own company's lessons
    if (user.role === "ADMIN" && user.companyId !== lesson.module.companyId) {
      return NextResponse.json({ error: "Access denied to modify other company lesson." }, { status: 403 });
    }

    const body = await req.json();

    if (body.type && !VALID_TYPES.includes(body.type)) {
      return NextResponse.json(
        { error: `Invalid lesson type. Must be one of: ${VALID_TYPES.join(", ")}` },
        { status: 400 }
      );
    }

    if (body.source && !VALID_SOURCES.includes(body.source)) {
      return NextResponse.json(
        { error: `Invalid source. Must be one of: ${VALID_SOURCES.join(", ")}` },
        { status: 400 }
      );
    }

    const updated = await updateLesson(id, {
      title: typeof body.title === "string" ? body.title.trim() : undefined,
      type: body.type,
      source: body.source,
      urlOrFileKey: body.urlOrFileKey !== undefined ? body.urlOrFileKey : undefined,
      content: body.content !== undefined ? body.content : undefined,
      durationSec: body.durationSec !== undefined ? body.durationSec : undefined,
      sortOrder: body.sortOrder !== undefined ? body.sortOrder : undefined,
    });

    return NextResponse.json({ lesson: updated });
  } catch (error: any) {
    console.error("PATCH /api/lessons/[id] error:", error);
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message?.includes("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to update lesson" },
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

    const lesson = await getLessonById(id);
    if (!lesson) {
      return NextResponse.json({ error: "Lesson not found" }, { status: 404 });
    }

    // Tenant isolation: ADMIN can only delete their own company's lessons
    if (user.role === "ADMIN" && user.companyId !== lesson.module.companyId) {
      return NextResponse.json({ error: "Access denied to delete other company lesson." }, { status: 403 });
    }

    await deleteLesson(id);

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/lessons/[id] error:", error);
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message?.includes("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to delete lesson" },
      { status: 500 }
    );
  }
}
