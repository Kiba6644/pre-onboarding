import { NextRequest, NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth/session";
import { getAssessmentForTrack } from "@/lib/dal/assessments";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { searchParams } = new URL(req.url);
    const companyId = searchParams.get("companyId") || user.companyId;
    const jobTrackId = searchParams.get("jobTrackId") || user.jobTrackId;

    if (!companyId) {
      return NextResponse.json({ error: "Company ID is required" }, { status: 400 });
    }

    const assessment = await getAssessmentForTrack(companyId, jobTrackId, user.id);

    return NextResponse.json({ assessment });
  } catch (error: any) {
    console.error("GET /api/assessments error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to fetch assessment" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getSessionUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    if (user.role === "USER") {
      return NextResponse.json({ error: "Forbidden: Candidates cannot create assessments" }, { status: 403 });
    }

    const body = await req.json();
    const companyId = body.companyId || user.companyId;

    if (!companyId || !body.jobTrackId || !body.title) {
      return NextResponse.json({ error: "Missing required fields" }, { status: 400 });
    }

    const assessment = await prisma.assessment.create({
      data: {
        companyId,
        jobTrackId: body.jobTrackId,
        title: body.title,
        instructions: body.instructions || null,
        passMark: body.passMark !== undefined ? body.passMark : 85.0,
        maxAttempts: body.maxAttempts !== undefined ? body.maxAttempts : 5,
        timeLimitSec: body.timeLimitSec !== undefined ? body.timeLimitSec : null,
        drawConfig: typeof body.drawConfig === "object" ? JSON.stringify(body.drawConfig) : (body.drawConfig || "{}"),
        showAnswers: body.showAnswers !== undefined ? body.showAnswers : true,
        status: body.status || "PUBLISHED",
      },
    });

    return NextResponse.json({ assessment }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/assessments error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to create assessment" },
      { status: 500 }
    );
  }
}
