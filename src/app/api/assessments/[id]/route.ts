import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const { id } = await params;

    const assessment = await prisma.assessment.findUnique({
      where: { id },
      include: {
        jobTrack: true,
        questions: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    if (!assessment) {
      return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
    }

    if (user.role === "ADMIN" && assessment.companyId !== user.companyId) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    return NextResponse.json({ assessment });
  } catch (error: any) {
    console.error("GET /api/assessments/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch assessment." },
      { status: 500 }
    );
  }
}

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const { id } = await params;
    const body = await req.json();

    const assessment = await prisma.assessment.findUnique({
      where: { id },
    });

    if (!assessment) {
      return NextResponse.json({ error: "Assessment not found." }, { status: 404 });
    }

    if (user.role === "ADMIN" && assessment.companyId !== user.companyId) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    const updated = await prisma.assessment.update({
      where: { id },
      data: {
        ...(body.title !== undefined && { title: body.title }),
        ...(body.instructions !== undefined && { instructions: body.instructions }),
        ...(body.passMark !== undefined && { passMark: Number(body.passMark) }),
        ...(body.maxAttempts !== undefined && { maxAttempts: Number(body.maxAttempts) }),
        ...(body.timeLimitSec !== undefined && {
          timeLimitSec: body.timeLimitSec === null ? null : Number(body.timeLimitSec),
        }),
        ...(body.status !== undefined && { status: body.status }),
        ...(body.showAnswers !== undefined && { showAnswers: Boolean(body.showAnswers) }),
        ...(body.drawConfig !== undefined && {
          drawConfig:
            typeof body.drawConfig === "object"
              ? JSON.stringify(body.drawConfig)
              : String(body.drawConfig),
        }),
      },
      include: {
        jobTrack: true,
        questions: {
          orderBy: { createdAt: "asc" },
        },
      },
    });

    return NextResponse.json({ assessment: updated });
  } catch (error: any) {
    console.error("PATCH /api/assessments/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update assessment." },
      { status: 500 }
    );
  }
}
