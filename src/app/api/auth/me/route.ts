import { NextResponse } from "next/server";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

/**
 * Returns the authenticated session user and their associated StudentProfile, if any.
 */
export async function GET(): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json({ user: null, profile: null });
  }

  try {
    const profileRecord = await prisma.studentProfile.findUnique({
      where: { userId: user.userId },
    });

    if (!profileRecord) {
      return NextResponse.json({ user, profile: null });
    }

    const { embeddingVector: _embeddingVector, ...profile } = profileRecord;
    return NextResponse.json({ user, profile });
  } catch (error) {
    console.error("Failed to fetch current user profile:", error);
    return NextResponse.json(
      { error: "Failed to load session profile." },
      { status: 500 }
    );
  }
}
