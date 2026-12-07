import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import { prisma } from "@/lib/db";

export async function PATCH(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const { id } = await params;
    const body = await req.json();

    const question = await prisma.question.findUnique({
      where: { id },
      include: { assessment: true },
    });

    if (!question) {
      return NextResponse.json({ error: "Question not found." }, { status: 404 });
    }

    if (user.role === "ADMIN" && question.assessment.companyId !== user.companyId) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    const updated = await prisma.question.update({
      where: { id },
      data: {
        ...(body.prompt !== undefined && { prompt: body.prompt }),
        ...(body.type !== undefined && { type: body.type }),
        ...(body.options !== undefined && {
          options:
            body.options === null
              ? null
              : typeof body.options === "object"
              ? JSON.stringify(body.options)
              : body.options,
        }),
        ...(body.correctAnswer !== undefined && {
          correctAnswer:
            body.correctAnswer === null
              ? null
              : typeof body.correctAnswer === "object"
              ? JSON.stringify(body.correctAnswer)
              : body.correctAnswer,
        }),
        ...(body.rubric !== undefined && {
          rubric:
            body.rubric === null
              ? null
              : typeof body.rubric === "object"
              ? JSON.stringify(body.rubric)
              : body.rubric,
        }),
        ...(body.modelAnswer !== undefined && { modelAnswer: body.modelAnswer || null }),
        ...(body.maxPoints !== undefined && { maxPoints: Number(body.maxPoints) }),
        ...(body.maxDurationSec !== undefined && {
          maxDurationSec: body.maxDurationSec === null ? null : Number(body.maxDurationSec),
        }),
        ...(body.explanation !== undefined && { explanation: body.explanation || null }),
      },
    });

    return NextResponse.json({ question: updated });
  } catch (error: any) {
    console.error("PATCH /api/questions/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to update question." },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const { id } = await params;

    const question = await prisma.question.findUnique({
      where: { id },
      include: { assessment: true },
    });

    if (!question) {
      return NextResponse.json({ error: "Question not found." }, { status: 404 });
    }

    if (user.role === "ADMIN" && question.assessment.companyId !== user.companyId) {
      return NextResponse.json({ error: "Access denied." }, { status: 403 });
    }

    await prisma.question.delete({
      where: { id },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    console.error("DELETE /api/questions/[id] error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to delete question." },
      { status: 500 }
    );
  }
}
