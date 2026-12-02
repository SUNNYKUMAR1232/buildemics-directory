import { NextRequest, NextResponse } from "next/server";
import { type Prisma } from "@prisma/client";
import { z } from "zod";
import { runProfileNanoPipeline } from "@/lib/ai/pipeline";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { computeTextEmbedding } from "@/lib/search";
import { type GeneratedProfileDraft } from "@/types/profile";

export const runtime = "nodejs";

const GenerateProfileBodySchema = z.object({
  extraText: z.string().max(30_000).optional(),
});

function buildEmbeddingSourceText(draft: GeneratedProfileDraft): string {
  const projectParts = draft.projects.flatMap((project) => [
    project.title,
    project.summary,
    project.role ?? "",
    project.subject ?? "",
    ...project.tags,
  ]);

  return [
    draft.name,
    draft.headline,
    draft.bio,
    draft.school ?? "",
    draft.researchMentorTopic ?? "",
    ...draft.skills,
    ...draft.subjects,
    ...projectParts,
  ]
    .filter(Boolean)
    .join(" ");
}

/**
 * POST /api/generate-profile
 * Runs the 4-stage Runtime Multi-Nano-Agent Pipeline on the authenticated student's
 * stored rawSourceText + optional extraText, updates draft profile fields without
 * modifying isPublic or isPublished, and returns { draft, trace, mode, warnings }.
 */
export async function POST(request: NextRequest): Promise<NextResponse> {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  let extraText = "";
  const rawBodyText = await request.text();
  if (rawBodyText.trim()) {
    let parsedJson: unknown;
    try {
      parsedJson = JSON.parse(rawBodyText);
    } catch {
      return NextResponse.json(
        { error: "Invalid JSON request body." },
        { status: 400 }
      );
    }

    const parsedBody = GenerateProfileBodySchema.safeParse(parsedJson);
    if (!parsedBody.success) {
      return NextResponse.json(
        {
          error:
            parsedBody.error.issues[0]?.message ??
            "Invalid generate-profile request payload.",
        },
        { status: 400 }
      );
    }
    extraText = parsedBody.data.extraText?.trim() ?? "";
  }

  try {
    const profile = await prisma.studentProfile.findUnique({
      where: { userId: sessionUser.userId },
      select: {
        id: true,
        name: true,
        rawSourceText: true,
      },
    });

    if (!profile) {
      return NextResponse.json(
        { error: "Student profile not found." },
        { status: 404 }
      );
    }

    const combinedSourceText = [profile.rawSourceText.trim(), extraText]
      .filter(Boolean)
      .join("\n\n---\n\n");

    const result = await runProfileNanoPipeline({
      fallbackName: profile.name || sessionUser.name,
      rawSourceText: combinedSourceText,
    });

    const { draft } = result;
    const embeddingVector = await computeTextEmbedding(
      buildEmbeddingSourceText(draft)
    );

    const serializedProjects = draft.projects.map((project) => ({
      title: project.title,
      summary: project.summary,
      role: project.role ?? null,
      subject: project.subject ?? null,
      url: project.url ?? null,
      tags: project.tags,
      isBuildemicsResearch: project.isBuildemicsResearch,
    })) as Prisma.InputJsonValue;

    const serializedLinks = draft.links.map((link) => ({
      label: link.label,
      url: link.url,
    })) as Prisma.InputJsonValue;

    // Update draft fields strictly without changing isPublic or isPublished.
    await prisma.studentProfile.update({
      where: { id: profile.id },
      data: {
        name: draft.name,
        school: draft.school ?? null,
        grade: draft.grade ?? null,
        headline: draft.headline,
        bio: draft.bio,
        skills: draft.skills as Prisma.InputJsonValue,
        subjects: draft.subjects as Prisma.InputJsonValue,
        projects: serializedProjects,
        links: serializedLinks,
        researchMentorTopic: draft.researchMentorTopic ?? null,
        embeddingVector: embeddingVector as Prisma.InputJsonValue,
      },
    });

    return NextResponse.json({
      draft: result.draft,
      trace: result.trace,
      mode: result.mode,
      warnings: result.warnings,
    });
  } catch (error) {
    console.error("Profile generation pipeline error:", error);
    return NextResponse.json(
      { error: "Failed to generate student profile draft." },
      { status: 500 }
    );
  }
}
