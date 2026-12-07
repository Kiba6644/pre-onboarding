import { NextRequest, NextResponse } from "next/server";
import { assertRole, getSessionUser } from "@/lib/auth/session";
import { createLesson } from "@/lib/dal/modules";
import { prisma } from "@/lib/db";

const VALID_TYPES = ["TEXT", "VIDEO", "PDF"] as const;
const VALID_SOURCES = ["UPLOAD", "EMBED"] as const;

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const moduleId = searchParams.get("moduleId");

    if (!moduleId) {
      return NextResponse.json({ error: "moduleId parameter is required" }, { status: 400 });
    }

    const moduleObj = await prisma.module.findUnique({
      where: { id: moduleId },
    });

    if (!moduleObj) {
      return NextResponse.json({ error: "Module not found" }, { status: 404 });
    }

    // Tenant isolation
    if (user.role !== "SUPER_ADMIN" && user.companyId !== moduleObj.companyId) {
      return NextResponse.json({ error: "Access denied to other company module." }, { status: 403 });
    }

    // USER role can only see lessons in published modules
    if (user.role === "USER" && moduleObj.status !== "PUBLISHED") {
      return NextResponse.json({ error: "Access denied: Module is not published." }, { status: 403 });
    }

    const lessons = await prisma.lesson.findMany({
      where: { moduleId },
      orderBy: { sortOrder: "asc" },
    });

    return NextResponse.json({ lessons });
  } catch (error: any) {
    console.error("GET /api/lessons error:", error);
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message?.includes("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to fetch lessons" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);

    const body = await req.json();

    if (!body.moduleId || typeof body.moduleId !== "string") {
      return NextResponse.json({ error: "moduleId is required" }, { status: 400 });
    }

    if (!body.title || typeof body.title !== "string" || !body.title.trim()) {
      return NextResponse.json({ error: "title is required" }, { status: 400 });
    }

    if (!body.type || !VALID_TYPES.includes(body.type)) {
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

    const moduleObj = await prisma.module.findUnique({
      where: { id: body.moduleId },
    });

    if (!moduleObj) {
      return NextResponse.json({ error: "Module not found" }, { status: 404 });
    }

    // Tenant isolation: ADMIN can only add lessons to their own company's modules
    if (user.role === "ADMIN" && user.companyId !== moduleObj.companyId) {
      return NextResponse.json({ error: "Access denied to other company module." }, { status: 403 });
    }

    const created = await createLesson({
      moduleId: body.moduleId,
      title: body.title.trim(),
      type: body.type,
      source: body.source || "UPLOAD",
      urlOrFileKey: body.urlOrFileKey || null,
      content: body.content || null,
      durationSec: typeof body.durationSec === "number" ? body.durationSec : null,
      sortOrder: typeof body.sortOrder === "number" ? body.sortOrder : undefined,
    });

    return NextResponse.json({ lesson: created }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/lessons error:", error);
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    if (error.message?.includes("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to create lesson" },
      { status: 500 }
    );
  }
}
