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

    if (user.role === "ADMIN" && user.companyId !== id) {
      return NextResponse.json({ error: "Access denied to other company curriculum." }, { status: 403 });
    }

    const [modules, assessments, jobTracks] = await Promise.all([
      prisma.module.findMany({
        where: { companyId: id },
        include: {
          lessons: {
            orderBy: { sortOrder: "asc" },
          },
          moduleTracks: {
            include: {
              jobTrack: true,
            },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.assessment.findMany({
        where: { companyId: id },
        include: {
          jobTrack: true,
          questions: {
            orderBy: { createdAt: "asc" },
          },
        },
        orderBy: { createdAt: "asc" },
      }),
      prisma.jobTrack.findMany({
        where: { companyId: id },
        orderBy: { name: "asc" },
      }),
    ]);

    return NextResponse.json({ modules, assessments, jobTracks });
  } catch (error: any) {
    console.error("GET curriculum error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to load curriculum data." },
      { status: 500 }
    );
  }
}
