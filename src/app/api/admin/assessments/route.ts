import { NextRequest, NextResponse } from "next/server";
import { assertRole } from "@/lib/auth/session";
import {
  getAdminAssessments,
  updateAssessmentSettings,
  createAssessmentAdmin,
} from "@/lib/dal/assessments";
import { logAudit } from "@/lib/audit";
import { z } from "zod";

const UpdateAssessmentSchema = z.object({
  assessmentId: z.string().optional(),
  id: z.string().optional(),
  companyId: z.string().optional(),
  title: z.string().min(1, "Title cannot be empty").optional(),
  instructions: z.string().nullable().optional(),
  passMark: z.number().min(0).max(100).optional(),
  timeLimitSec: z.number().min(0).nullable().optional(),
  maxAttempts: z.number().int().min(1).optional(),
  showAnswers: z.boolean().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
  drawConfig: z
    .union([
      z.string(),
      z.object({
        mcqCount: z.number().optional(),
        writtenCount: z.number().optional(),
        audioCount: z.number().optional(),
      }),
    ])
    .optional(),
});

const CreateAssessmentSchema = z.object({
  companyId: z.string().optional(),
  jobTrackId: z.string().min(1, "jobTrackId is required"),
  title: z.string().min(1, "Title is required"),
  instructions: z.string().nullable().optional(),
  passMark: z.number().min(0).max(100).optional(),
  maxAttempts: z.number().int().min(1).optional(),
  timeLimitSec: z.number().min(0).nullable().optional(),
  drawConfig: z.any().optional(),
  showAnswers: z.boolean().optional(),
  status: z.enum(["DRAFT", "PUBLISHED", "ARCHIVED"]).optional(),
});

/**
 * GET /api/admin/assessments?companyId=...
 * Returns company's assessment configurations, tracks, and questions pool.
 */
export async function GET(req: NextRequest) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const queryCompanyId = req.nextUrl.searchParams.get("companyId");

    let companyId: string;
    if (user.role === "SUPER_ADMIN") {
      companyId = queryCompanyId || user.companyId || "";
      if (!companyId) {
        return NextResponse.json(
          { error: "companyId query parameter is required for SUPER_ADMIN." },
          { status: 400 }
        );
      }
    } else {
      if (!user.companyId) {
        return NextResponse.json(
          { error: "No company associated with this admin account." },
          { status: 403 }
        );
      }
      if (queryCompanyId && queryCompanyId !== user.companyId) {
        return NextResponse.json(
          { error: "Forbidden: Cannot access assessments for other companies." },
          { status: 403 }
        );
      }
      companyId = user.companyId;
    }

    const data = await getAdminAssessments(companyId);
    return NextResponse.json(data);
  } catch (error: any) {
    console.error("GET /api/admin/assessments error:", error);
    const isForbidden =
      error.message?.includes("FORBIDDEN") ||
      error.message?.includes("UNAUTHORIZED") ||
      error.message?.includes("Insufficient permissions");
    return NextResponse.json(
      { error: error.message || "Failed to fetch assessments" },
      { status: isForbidden ? 403 : 500 }
    );
  }
}

/**
 * PATCH /api/admin/assessments
 * Updates assessment settings (title, passMark, timeLimitSec, maxAttempts, etc.).
 */
export async function PATCH(req: NextRequest) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const body = await req.json();

    const parsed = UpdateAssessmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid input",
          details: parsed.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`),
        },
        { status: 400 }
      );
    }

    const targetAssessmentId = parsed.data.assessmentId || parsed.data.id;
    if (!targetAssessmentId) {
      return NextResponse.json(
        { error: "assessmentId or id is required in request body." },
        { status: 400 }
      );
    }

    let scopedCompanyId: string | null = null;
    if (user.role === "ADMIN") {
      if (!user.companyId) {
        return NextResponse.json(
          { error: "No company associated with this admin account." },
          { status: 403 }
        );
      }
      if (parsed.data.companyId && parsed.data.companyId !== user.companyId) {
        return NextResponse.json(
          { error: "Forbidden: Cannot modify assessments for other companies." },
          { status: 403 }
        );
      }
      scopedCompanyId = user.companyId;
    } else if (parsed.data.companyId) {
      scopedCompanyId = parsed.data.companyId;
    }

    const updated = await updateAssessmentSettings(
      targetAssessmentId,
      scopedCompanyId,
      parsed.data
    );

    await logAudit({
      companyId: updated.companyId,
      actorEmail: user.email,
      action: "SETTINGS_CHANGE",
      entityType: "ASSESSMENT",
      entityId: updated.id,
      details: {
        title: updated.title,
        passMark: updated.passMark,
        timeLimitSec: updated.timeLimitSec,
        maxAttempts: updated.maxAttempts,
      },
    });

    return NextResponse.json({ assessment: updated });
  } catch (error: any) {
    console.error("PATCH /api/admin/assessments error:", error);
    const isForbidden =
      error.message?.includes("FORBIDDEN") ||
      error.message?.includes("UNAUTHORIZED") ||
      error.message?.includes("Insufficient permissions");
    const isNotFound = error.message?.includes("not found");
    return NextResponse.json(
      { error: error.message || "Failed to update assessment" },
      { status: isForbidden ? 403 : isNotFound ? 404 : 400 }
    );
  }
}

/**
 * POST /api/admin/assessments
 * Creates a new assessment configuration for a company job track.
 */
export async function POST(req: NextRequest) {
  try {
    const user = await assertRole(["ADMIN", "SUPER_ADMIN"]);
    const body = await req.json();

    const parsed = CreateAssessmentSchema.safeParse(body);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: "Invalid input",
          details: parsed.error.errors.map((e) => `${e.path.join(".")}: ${e.message}`),
        },
        { status: 400 }
      );
    }

    let companyId: string;
    if (user.role === "SUPER_ADMIN") {
      companyId = parsed.data.companyId || user.companyId || "";
      if (!companyId) {
        return NextResponse.json(
          { error: "companyId is required." },
          { status: 400 }
        );
      }
    } else {
      if (!user.companyId) {
        return NextResponse.json(
          { error: "No company associated with this admin account." },
          { status: 403 }
        );
      }
      if (parsed.data.companyId && parsed.data.companyId !== user.companyId) {
        return NextResponse.json(
          { error: "Forbidden: Cannot create assessments for other companies." },
          { status: 403 }
        );
      }
      companyId = user.companyId;
    }

    const created = await createAssessmentAdmin(companyId, parsed.data);

    await logAudit({
      companyId: created.companyId,
      actorEmail: user.email,
      action: "SETTINGS_CHANGE",
      entityType: "ASSESSMENT",
      entityId: created.id,
      details: {
        action: "CREATE_ASSESSMENT",
        title: created.title,
        jobTrackId: created.jobTrackId,
      },
    });

    return NextResponse.json({ assessment: created }, { status: 201 });
  } catch (error: any) {
    console.error("POST /api/admin/assessments error:", error);
    const isForbidden =
      error.message?.includes("FORBIDDEN") ||
      error.message?.includes("UNAUTHORIZED") ||
      error.message?.includes("Insufficient permissions");
    return NextResponse.json(
      { error: error.message || "Failed to create assessment" },
      { status: isForbidden ? 403 : 400 }
    );
  }
}
