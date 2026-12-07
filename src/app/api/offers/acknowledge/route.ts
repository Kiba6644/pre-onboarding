import { NextRequest, NextResponse } from "next/server";
import { assertAuthenticated } from "@/lib/auth/session";
import { acknowledgeOfferLetter } from "@/lib/dal/offers";

export async function POST(req: NextRequest) {
  try {
    const user = await assertAuthenticated();
    const body = await req.json();
    const { offerId } = body;

    if (!offerId) {
      return NextResponse.json({ error: "offerId is required." }, { status: 400 });
    }

    const ipAddress =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      undefined;

    const updatedOffer = await acknowledgeOfferLetter(
      offerId,
      user.id,
      user.email,
      ipAddress
    );

    return NextResponse.json({
      success: true,
      offer: updatedOffer,
      message: `Offer letter (v${updatedOffer.version}) successfully acknowledged.`,
    });
  } catch (error: any) {
    console.error("Offer acknowledgment error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to acknowledge offer letter." },
      { status: 400 }
    );
  }
}
