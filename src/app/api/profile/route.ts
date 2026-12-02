import { revalidatePath } from "next/cache";
import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { getSessionUser, type SessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { computeDeterministicEmbedding } from "@/lib/search";
import {
  ProfileUpdateInputSchema,
  slugifyName,
  type ProfileUpdateInput,
} from "@/types/profile";

async function generateUniqueSlug(name: string): Promise<string> {
  const baseSlug = slugifyName(name);
  const existing = await prisma.studentProfile.findUnique({
    where: { slug: baseSlug },
    select: { id: true },
  });

  if (!existing) {
    return baseSlug;
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const suffix = Math.random().toString(36).slice(2, 7);
    const candidate = `${baseSlug}-${suffix}`;
    const collision = await prisma.studentProfile.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!collision) {
      return candidate;
    }
  }

  return `${baseSlug}-${Date.now().toString(36)}`;
}

async function ensureStudentProfile(user: SessionUser) {
  const existing = await prisma.studentProfile.findUnique({
    where: { userId: user.userId },
    include: {
      artifacts: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (existing) {
    return existing;
  }

  const slug = await generateUniqueSlug(user.name);
  return prisma.studentProfile.create({
    data: {
      userId: user.userId,
      slug,
      name: user.name,
      email: user.email,
      privacySettings: {
        hideSchool: false,
        hideEmail: true,
        hideGrade: false,
      },
      isPublic: false,
      isPublished: false,
    },
    include: {
      artifacts: {
        orderBy: { createdAt: "desc" },
      },
    },
  });
}

function deduplicateStrings(items: string[]): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of items) {
    const trimmed = raw.trim();
    if (!trimmed) {
      continue;
    }
    const key = trimmed.toLowerCase();
    if (seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(trimmed);
  }

  return result;
}

function buildSearchableProfileText(
  input: ProfileUpdateInput,
  researchMentorTopic: string | null
): string {
  const projectParts = input.projects.flatMap((project) => [
    project.title,
    project.summary,
    project.role ?? "",
    project.subject ?? "",
    ...project.tags,
  ]);

  return [
    input.name,
    input.headline,
    input.bio,
    input.privacySettings.hideSchool ? "" : input.school ?? "",
    researchMentorTopic ?? "",
    ...input.skills,
    ...input.subjects,
    ...projectParts,
  ]
    .map((part) => part.trim())
    .filter(Boolean)
    .join(" ");
}

/**
 * GET /api/profile
 * Returns the authenticated user's StudentProfile (creating a default private
 * profile if none exists yet) along with uploaded artifacts ordered newest first.
 */
export async function GET(): Promise<NextResponse> {
  const user = await getSessionUser();
  if (!user) {
    return NextResponse.json(
      { error: "Authentication required." },
      { status: 401 }
    );
  }

  try {
    const profileWithArtifacts = await ensureStudentProfile(user);
    const { artifacts, ...profile } = profileWithArtifacts;

    return NextResponse.json({
      profile,
      artifacts,
    });
  } catch (error) {
    console.error("Failed to fetch student profile:", error);
    return NextResponse.json(
      { error: "Unable to load student profile." },
      { status: 500 }
    );
  }
}

/**
 * PUT /api/profile
 * Validates and updates the authenticated student's editable profile fields,
 * per-field privacy settings, publication state, and 64-dim embedding vector.
 */
export async function PUT(request: Request): Promise<NextResponse> {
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

  const parsed = ProfileUpdateInputSchema.safeParse(body);
  if (!parsed.success) {
    const issue = parsed.error.issues[0];
    const path = issue?.path?.length ? `${issue.path.join(".")}: ` : "";
    return NextResponse.json(
      { error: `${path}${issue?.message ?? "Invalid profile input."}` },
      { status: 400 }
    );
  }

  try {
    const existing = await ensureStudentProfile(user);
    const data = parsed.data;

    const cleanSkills = deduplicateStrings(data.skills);
    const cleanSubjects = deduplicateStrings(data.subjects);
    const cleanProjects = data.projects.map((project) => ({
      title: project.title.trim(),
      summary: project.summary.trim(),
      role: project.role?.trim() || null,
      subject: project.subject?.trim() || null,
      url: project.url?.trim() || null,
      tags: deduplicateStrings(project.tags),
      isBuildemicsResearch: Boolean(project.isBuildemicsResearch),
    }));
    const cleanLinks = data.links.map((link) => ({
      label: link.label.trim(),
      url: link.url.trim(),
    }));

    const normalizedInput: ProfileUpdateInput = {
      ...data,
      name: data.name.trim(),
      email: data.email?.trim() || null,
      school: data.school?.trim() || null,
      grade: data.grade?.trim() || null,
      headline: data.headline.trim(),
      bio: data.bio.trim(),
      skills: cleanSkills,
      subjects: cleanSubjects,
      projects: cleanProjects,
      links: cleanLinks,
    };

    const searchText = buildSearchableProfileText(
      normalizedInput,
      existing.researchMentorTopic
    );
    const embeddingVector = computeDeterministicEmbedding(searchText);

    const updated = await prisma.studentProfile.update({
      where: { id: existing.id },
      data: {
        name: normalizedInput.name,
        email: normalizedInput.email ?? null,
        school: normalizedInput.school ?? null,
        grade: normalizedInput.grade ?? null,
        headline: normalizedInput.headline,
        bio: normalizedInput.bio,
        skills: normalizedInput.skills as unknown as Prisma.InputJsonValue,
        subjects: normalizedInput.subjects as unknown as Prisma.InputJsonValue,
        projects: normalizedInput.projects as unknown as Prisma.InputJsonValue,
        links: normalizedInput.links as unknown as Prisma.InputJsonValue,
        privacySettings:
          normalizedInput.privacySettings as unknown as Prisma.InputJsonValue,
        isPublished:
          normalizedInput.isPublished !== undefined
            ? normalizedInput.isPublished
            : existing.isPublished,
        embeddingVector: embeddingVector as unknown as Prisma.InputJsonValue,
      },
    });

    revalidatePath("/");
    revalidatePath(`/students/${updated.slug}`);

    return NextResponse.json({ profile: updated });
  } catch (error) {
    console.error("Failed to update student profile:", error);
    return NextResponse.json(
      { error: "Unable to save student profile." },
      { status: 500 }
    );
  }
}
