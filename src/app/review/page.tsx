import { getSessionUser } from "@/lib/auth/session";
import { notFound, redirect } from "next/navigation";
import ReviewCanvas from "@/components/review/ReviewCanvas";

export default async function ReviewPage() {
  const user = await getSessionUser();

  // In production, this design token & specification review canvas is strictly reserved for Super Admins
  if (process.env.NODE_ENV === "production") {
    if (!user || user.role !== "SUPER_ADMIN") {
      notFound();
    }
  }

  return <ReviewCanvas currentUser={user} />;
}
