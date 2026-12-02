import { NextResponse } from "next/server";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const ConsentSchema = z.object({
  isPublic: z.boolean({
    required_error: "isPublic consent boolean is required.",
    invalid_type_error: "isPublic must be a boolean.",
  }),
});

/**
 * Updates explicit public directory opt-in consent for the authenticated student's profile.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = ConsentSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message || "Invalid consent payload.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  try {
    const existing = await prisma.studentProfile.findUnique({
      where: { userId: user.userId },
      select: { id: true },
    });

    if (!existing) {
      return NextResponse.json(
        { error: "Student profile not found." },
        { status: 404 }
      );
    }

    const updated = await prisma.studentProfile.update({
      where: { userId: user.userId },
      data: { isPublic: parsed.data.isPublic },
      select: { isPublic: true },
    });

    return NextResponse.json({ isPublic: updated.isPublic });
  } catch (error) {
    console.error("Consent update error:", error);
    return NextResponse.json(
      { error: "Unable to update consent preference." },
      { status: 500 }
    );
  }
}
