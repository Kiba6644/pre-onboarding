import { NextRequest, NextResponse } from "next/server";
import { assertAuthenticated, assertRole } from "@/lib/auth/session";
import { uploadOfferLetter, getLatestOfferLetter } from "@/lib/dal/offers";
import { prisma } from "@/lib/db";

export async function GET(req: NextRequest) {
  try {
    const user = await assertAuthenticated();

    const queryUserId = req.nextUrl.searchParams.get("userId");
    let targetUserId = user.id;

    if (queryUserId && queryUserId !== user.id) {
      if (!["MANAGER", "ADMIN", "SUPER_ADMIN"].includes(user.role)) {
        return NextResponse.json(
          { error: "Forbidden: Candidates may only view their own offer letter." },
          { status: 403 }
        );
      }
      targetUserId = queryUserId;
    }

    const offer = await getLatestOfferLetter(targetUserId, user.companyId || undefined);

    return NextResponse.json({ offer });
  } catch (error: any) {
    console.error("Get offer error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to retrieve offer letter." },
      { status: error.message === "UNAUTHORIZED" ? 401 : 400 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await assertRole(["MANAGER", "ADMIN", "SUPER_ADMIN"]);
    const formData = await req.formData();

    const file = formData.get("file") as File | null;
    const targetUserId = formData.get("userId") as string | null;

    if (!file || !targetUserId) {
      return NextResponse.json(
        { error: "Both 'file' and target 'userId' are required." },
        { status: 400 }
      );
    }

    const candidate = await prisma.user.findUnique({
      where: { id: targetUserId },
    });

    if (!candidate || !candidate.companyId) {
      return NextResponse.json(
        { error: "Candidate not found or not associated with a company." },
        { status: 404 }
      );
    }

    // Role tenant check
    if (user.role !== "SUPER_ADMIN" && user.companyId && candidate.companyId !== user.companyId) {
      return NextResponse.json(
        { error: "Tenant violation: You cannot upload offers for a candidate in another company." },
        { status: 403 }
      );
    }

    const arrayBuffer = await file.arrayBuffer();
    const buffer = Buffer.from(arrayBuffer);

    // Size limit 20MB
    if (buffer.length > 20 * 1024 * 1024) {
      return NextResponse.json(
        { error: "Offer letter file exceeds 20MB limit." },
        { status: 400 }
      );
    }

    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      undefined;

    const offerResult = await uploadOfferLetter({
      userId: targetUserId,
      fileBuffer: buffer,
      fileName: file.name,
      actorEmail: user.email,
      actorId: user.id,
      companyId: candidate.companyId,
      ipAddress,
    });

    return NextResponse.json({
      success: true,
      offer: offerResult,
      message: `Offer letter (Version ${offerResult.version}) uploaded successfully for candidate.`,
    });
  } catch (error: any) {
    console.error("Upload offer letter error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to upload offer letter." },
      { status: 400 }
    );
  }
}
