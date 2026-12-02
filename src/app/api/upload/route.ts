import { NextRequest, NextResponse } from "next/server";
import { ArtifactType, type StudentProfile } from "@prisma/client";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { extractTextFromPdfBuffer } from "@/lib/parsers/pdf";
import { fetchUrlMetadata, validatePublicHttpUrl } from "@/lib/parsers/url";
import { slugifyName } from "@/types/profile";

export const runtime = "nodejs";

const MAX_FILE_BYTES = 5 * 1024 * 1024;
const MAX_TEXT_FILE_CHARS = 25_000;
const MAX_RAW_SOURCE_CHARS = 60_000;

const JsonUploadSchema = z.object({
  type: z.enum(["PROJECT_LINK", "PROJECT_NOTE"]),
  title: z.string().trim().min(1, "Title is required.").max(160),
  sourceUrl: z.string().trim().optional(),
  note: z.string().trim().max(25_000).optional(),
});

async function generateUniqueSlug(name: string): Promise<string> {
  const baseSlug = slugifyName(name);
  const existing = await prisma.studentProfile.findUnique({
    where: { slug: baseSlug },
    select: { id: true },
  });
  if (!existing) return baseSlug;

  const suffix = Math.random().toString(36).slice(2, 7);
  return `${baseSlug}-${suffix}`;
}

async function findOrCreateStudentProfile(sessionUser: {
  userId: string;
  email: string;
  name: string;
}): Promise<StudentProfile> {
  const existing = await prisma.studentProfile.findUnique({
    where: { userId: sessionUser.userId },
  });
  if (existing) return existing;

  const slug = await generateUniqueSlug(sessionUser.name);
  return prisma.studentProfile.create({
    data: {
      userId: sessionUser.userId,
      slug,
      name: sessionUser.name,
      email: sessionUser.email,
    },
  });
}

async function recomputeProfileRawSourceText(profileId: string): Promise<string> {
  const artifacts = await prisma.uploadedArtifact.findMany({
    where: { profileId },
    orderBy: { createdAt: "asc" },
  });

  const sections = artifacts
    .map((artifact) => {
      const header = `[${artifact.type}] ${artifact.title}${
        artifact.sourceUrl ? ` (${artifact.sourceUrl})` : ""
      }`;
      const body = artifact.extractedText.trim();
      return body ? `${header}\n${body}` : header;
    })
    .filter(Boolean);

  const combined = sections
    .join("\n\n---\n\n")
    .slice(0, MAX_RAW_SOURCE_CHARS)
    .trim();

  await prisma.studentProfile.update({
    where: { id: profileId },
    data: { rawSourceText: combined },
  });

  return combined;
}

function normalizePlainText(input: string): string {
  return input
    .replace(/\r\n?/g, "\n")
    .replace(/[^\S\n]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .slice(0, MAX_TEXT_FILE_CHARS)
    .trimEnd();
}

function resolveFileArtifactType(
  requestedType: string | null,
  isPdf: boolean
): ArtifactType {
  if (requestedType === ArtifactType.RESUME_PDF) {
    return ArtifactType.RESUME_PDF;
  }
  if (requestedType === ArtifactType.PROJECT_FILE) {
    return ArtifactType.PROJECT_FILE;
  }
  return isPdf ? ArtifactType.RESUME_PDF : ArtifactType.PROJECT_FILE;
}

/**
 * GET /api/upload
 * Lists the authenticated student's uploaded artifacts, newest first.
 */
export async function GET() {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: sessionUser.userId },
    select: { id: true, rawSourceText: true },
  });

  if (!profile) {
    return NextResponse.json({ artifacts: [], rawSourceText: "" });
  }

  const artifacts = await prisma.uploadedArtifact.findMany({
    where: { profileId: profile.id },
    orderBy: { createdAt: "desc" },
  });

  return NextResponse.json({
    artifacts,
    rawSourceText: profile.rawSourceText,
  });
}

async function handleMultipartUpload(
  request: NextRequest,
  sessionUser: { userId: string; email: string; name: string }
) {
  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json(
      { error: "Invalid multipart form data." },
      { status: 400 }
    );
  }

  const fileEntry = formData.get("file");
  if (!(fileEntry instanceof File) || fileEntry.size === 0) {
    return NextResponse.json(
      { error: "A non-empty file field is required." },
      { status: 400 }
    );
  }

  if (fileEntry.size > MAX_FILE_BYTES) {
    return NextResponse.json(
      { error: "File exceeds the 5MB maximum upload limit." },
      { status: 400 }
    );
  }

  const fileName = fileEntry.name || "uploaded-file";
  const lowerName = fileName.toLowerCase();
  const mimeType = (fileEntry.type || "").toLowerCase();

  const isPdf = mimeType === "application/pdf" || lowerName.endsWith(".pdf");
  const isText =
    mimeType.startsWith("text/") ||
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".md") ||
    lowerName.endsWith(".markdown");

  if (!isPdf && !isText) {
    return NextResponse.json(
      {
        error:
          "Unsupported file format. Please upload a PDF, TXT, or Markdown file.",
      },
      { status: 400 }
    );
  }

  const rawTypeEntry = formData.get("type");
  const requestedType =
    typeof rawTypeEntry === "string" ? rawTypeEntry.trim() : null;
  const artifactType = resolveFileArtifactType(requestedType, isPdf);

  const rawTitleEntry = formData.get("title");
  const title = (
    typeof rawTitleEntry === "string" && rawTitleEntry.trim()
      ? rawTitleEntry.trim()
      : fileName
  ).slice(0, 160);

  const buffer = Buffer.from(await fileEntry.arrayBuffer());
  let extractedText = "";
  let warning: string | undefined;

  if (isPdf) {
    const pdfResult = await extractTextFromPdfBuffer(buffer);
    extractedText = pdfResult.text;
    warning = pdfResult.warning;
  } else {
    extractedText = normalizePlainText(buffer.toString("utf8"));
    if (!extractedText) {
      warning = "Uploaded text file contained no readable content.";
    }
  }

  const profile = await findOrCreateStudentProfile(sessionUser);
  const artifact = await prisma.uploadedArtifact.create({
    data: {
      profileId: profile.id,
      type: artifactType,
      title,
      extractedText,
    },
  });

  const rawSourceText = await recomputeProfileRawSourceText(profile.id);

  return NextResponse.json(
    {
      artifact,
      rawSourceText,
      ...(warning ? { warning } : {}),
    },
    { status: 201 }
  );
}

async function handleJsonUpload(
  request: NextRequest,
  sessionUser: { userId: string; email: string; name: string }
) {
  let rawBody: unknown;
  try {
    rawBody = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = JsonUploadSchema.safeParse(rawBody);
  if (!parsed.success) {
    return NextResponse.json(
      {
        error: parsed.error.issues[0]?.message ?? "Invalid upload payload.",
      },
      { status: 400 }
    );
  }

  const { type, title, sourceUrl, note } = parsed.data;
  let resolvedUrl: string | null = null;
  let extractedText = "";

  if (type === "PROJECT_LINK") {
    if (!sourceUrl) {
      return NextResponse.json(
        { error: "sourceUrl is required when type is PROJECT_LINK." },
        { status: 400 }
      );
    }

    let metadata;
    try {
      metadata = await fetchUrlMetadata(sourceUrl);
    } catch (err) {
      const message =
        err instanceof Error ? err.message : "Invalid project URL.";
      return NextResponse.json({ error: message }, { status: 400 });
    }

    resolvedUrl = metadata.url;
    const parts = [
      note ? `Student Note: ${normalizePlainText(note)}` : "",
      metadata.summaryText,
    ].filter(Boolean);
    extractedText = parts.join("\n\n").slice(0, MAX_TEXT_FILE_CHARS).trim();
  } else {
    const cleanNote = note ? normalizePlainText(note) : "";
    if (!cleanNote) {
      return NextResponse.json(
        { error: "note is required when type is PROJECT_NOTE." },
        { status: 400 }
      );
    }

    if (sourceUrl) {
      try {
        resolvedUrl = validatePublicHttpUrl(sourceUrl).toString();
      } catch (err) {
        const message =
          err instanceof Error ? err.message : "Invalid project URL.";
        return NextResponse.json({ error: message }, { status: 400 });
      }
    }

    extractedText = cleanNote;
  }

  const profile = await findOrCreateStudentProfile(sessionUser);
  const artifact = await prisma.uploadedArtifact.create({
    data: {
      profileId: profile.id,
      type:
        type === "PROJECT_LINK"
          ? ArtifactType.PROJECT_LINK
          : ArtifactType.PROJECT_NOTE,
      title,
      sourceUrl: resolvedUrl,
      extractedText,
    },
  });

  const rawSourceText = await recomputeProfileRawSourceText(profile.id);

  return NextResponse.json({ artifact, rawSourceText }, { status: 201 });
}

/**
 * POST /api/upload
 * Ingests either a multipart/form-data file (PDF resume or text/markdown project file)
 * or a JSON payload (PROJECT_LINK or PROJECT_NOTE), and updates StudentProfile.rawSourceText.
 */
export async function POST(request: NextRequest) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const contentType = (request.headers.get("content-type") ?? "").toLowerCase();

  if (contentType.includes("multipart/form-data")) {
    return handleMultipartUpload(request, sessionUser);
  }

  if (contentType.includes("application/json")) {
    return handleJsonUpload(request, sessionUser);
  }

  return NextResponse.json(
    {
      error:
        "Unsupported Content-Type. Expected multipart/form-data or application/json.",
    },
    { status: 415 }
  );
}

/**
 * DELETE /api/upload?id=<artifactId>
 * Deletes an artifact owned by the authenticated student and recomputes rawSourceText.
 */
export async function DELETE(request: NextRequest) {
  const sessionUser = await getSessionUser();
  if (!sessionUser) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const artifactId = request.nextUrl.searchParams.get("id")?.trim();
  if (!artifactId) {
    return NextResponse.json(
      { error: "Missing required id query parameter." },
      { status: 400 }
    );
  }

  const profile = await prisma.studentProfile.findUnique({
    where: { userId: sessionUser.userId },
    select: { id: true },
  });

  if (!profile) {
    return NextResponse.json({ error: "Artifact not found." }, { status: 404 });
  }

  const existing = await prisma.uploadedArtifact.findFirst({
    where: { id: artifactId, profileId: profile.id },
    select: { id: true },
  });

  if (!existing) {
    return NextResponse.json({ error: "Artifact not found." }, { status: 404 });
  }

  await prisma.uploadedArtifact.delete({
    where: { id: existing.id },
  });

  const rawSourceText = await recomputeProfileRawSourceText(profile.id);

  return NextResponse.json({
    deletedId: existing.id,
    rawSourceText,
  });
}
