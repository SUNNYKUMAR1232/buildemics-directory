import { NextRequest, NextResponse } from "next/server";
import { buildProfileMarkdown, getPublicProfileBySlug } from "@/lib/aeo";
import { getAppBaseUrl } from "@/types/profile";

export const dynamic = "force-dynamic";

interface RouteContext {
  params: Promise<{ slug: string }>;
}

/**
 * Serves a clean, structured Markdown representation of a consented public
 * student profile for LLM crawlers and AEO discovery.
 */
export async function GET(
  _request: NextRequest,
  context: RouteContext
): Promise<NextResponse> {
  const { slug } = await context.params;
  const profile = await getPublicProfileBySlug(slug);

  if (!profile) {
    return new NextResponse("Profile not found.", {
      status: 404,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
      },
    });
  }

  const markdown = buildProfileMarkdown(profile, getAppBaseUrl());

  return new NextResponse(markdown, {
    status: 200,
    headers: {
      "Content-Type": "text/markdown; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
