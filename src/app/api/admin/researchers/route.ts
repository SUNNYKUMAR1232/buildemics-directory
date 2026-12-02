import { timingSafeEqual } from "crypto";
import { NextRequest, NextResponse } from "next/server";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

const UpdateResearcherSchema = z.object({
  profileId: z.string().min(1, "profileId is required"),
  isFeaturedResearcher: z.boolean(),
  researchMentorTopic: z.string().max(180).nullable().optional(),
});

const ADMIN_PROFILE_SELECT = {
  id: true,
  slug: true,
  name: true,
  email: true,
  school: true,
  grade: true,
  isPublic: true,
  isPublished: true,
  isFeaturedResearcher: true,
  researchMentorTopic: true,
  updatedAt: true,
} as const;

function hasValidAdminSecret(req: NextRequest): boolean {
  const configuredSecret = process.env.ADMIN_SECRET;
  const headerSecret = req.headers.get("x-admin-secret");
  if (!configuredSecret || !headerSecret) {
    return false;
  }

  const expected = Buffer.from(configuredSecret, "utf8");
  const provided = Buffer.from(headerSecret, "utf8");
  if (expected.length !== provided.length) {
    return false;
  }

  return timingSafeEqual(expected, provided);
}

/**
 * Lists all student profiles for the Buildemics Admin Console.
 * Requires an authenticated ADMIN session or a valid `x-admin-secret` header.
 */
export async function GET(req: NextRequest): Promise<NextResponse> {
  if (!hasValidAdminSecret(req)) {
    const session = await getSessionUser();
    if (!session) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }
    if (session.role !== "ADMIN") {
      return NextResponse.json({ error: "Admin access required" }, { status: 403 });
    }
  }

  const researchers = await prisma.studentProfile.findMany({
    select: ADMIN_PROFILE_SELECT,
    orderBy: [{ isFeaturedResearcher: "desc" }, { updatedAt: "desc" }],
  });

  return NextResponse.json({ researchers });
}

/**
 * Updates a student's verified "Buildemics Researcher" badge flag and optional
 * PhD-mentored research topic. Strictly requires an authenticated ADMIN session.
 */
export async function PATCH(req: NextRequest): Promise<NextResponse> {
  const session = await getSessionUser();
  if (!session) {
    return NextResponse.json({ error: "Authentication required" }, { status: 401 });
  }
  if (session.role !== "ADMIN") {
    return NextResponse.json({ error: "Admin access required" }, { status: 403 });
  }

  let rawBody: unknown;
  try {
    rawBody = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON request body" }, { status: 400 });
  }

  const parsed = UpdateResearcherSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      { error: "Invalid input", issues: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { profileId, isFeaturedResearcher, researchMentorTopic } = parsed.data;

  const existing = await prisma.studentProfile.findUnique({
    where: { id: profileId },
    select: { id: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Student profile not found" }, { status: 404 });
  }

  const normalizedTopic =
    researchMentorTopic === undefined
      ? undefined
      : researchMentorTopic?.trim() || null;

  const updated = await prisma.studentProfile.update({
    where: { id: profileId },
    data: {
      isFeaturedResearcher,
      ...(normalizedTopic !== undefined
        ? { researchMentorTopic: normalizedTopic }
        : {}),
    },
    select: ADMIN_PROFILE_SELECT,
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath(`/researchers/${updated.slug}`);

  return NextResponse.json({ profile: updated });
}
