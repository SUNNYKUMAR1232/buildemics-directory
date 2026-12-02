import { NextRequest, NextResponse } from "next/server";
import { queryPublicProfiles } from "@/lib/search";

export const dynamic = "force-dynamic";

/**
 * Public directory search endpoint. Supports semantic/keyword query (`q`),
 * structured facet filters (`skill`, `subject`, `grade`), and `featured` toggle.
 * Only consented, published profiles are ever returned.
 */
export async function GET(request: NextRequest): Promise<NextResponse> {
  try {
    const { searchParams } = request.nextUrl;
    const q = searchParams.get("q") ?? undefined;
    const skill = searchParams.get("skill") ?? undefined;
    const subject = searchParams.get("subject") ?? undefined;
    const grade = searchParams.get("grade") ?? undefined;
    const featuredParam = searchParams.get("featured");
    const featuredOnly = featuredParam === "true" || featuredParam === "1";

    const result = await queryPublicProfiles({
      q,
      skill,
      subject,
      grade,
      featuredOnly,
    });

    return NextResponse.json({
      profiles: result.profiles,
      facets: result.facets,
      total: result.profiles.length,
    });
  } catch (error) {
    console.error("Directory search failed:", error);
    return NextResponse.json(
      { error: "Failed to search public student directory." },
      { status: 500 }
    );
  }
}
