import { NextResponse } from "next/server";
import { getAllPublicProfiles } from "@/lib/aeo";
import { getAppBaseUrl } from "@/types/profile";

export const dynamic = "force-dynamic";

/**
 * Serves the /llms.txt index following the llmstxt.org Markdown convention,
 * listing only consented and published student profiles with HTML and Markdown links.
 */
export async function GET(): Promise<NextResponse> {
  const baseUrl = getAppBaseUrl();
  const profiles = await getAllPublicProfiles();

  const lines: string[] = [
    "# Buildemics Student Public Directory",
    "",
    "> Searchable public directory of Buildemics student researchers, mentored research projects, academic interests, and technical portfolios.",
    "",
    "## Directory Resources",
    "",
    `- [Directory Home](${baseUrl}): Browse and search consented student profiles.`,
    `- [Full LLM Context](${baseUrl}/llms-full.txt): Complete Markdown compilation of all published student profiles.`,
    `- [Sitemap](${baseUrl}/sitemap.xml): XML sitemap of all public directory pages.`,
    "",
    "## Public Student Profiles",
    "",
  ];

  if (profiles.length === 0) {
    lines.push("- No public student profiles are currently published.");
  } else {
    for (const profile of profiles) {
      const profileUrl = `${baseUrl}/students/${profile.slug}`;
      const markdownUrl = `${profileUrl}/md`;
      const badges = profile.isFeaturedResearcher
        ? " [Buildemics Researcher]"
        : "";
      const summary =
        profile.headline.trim() ||
        profile.bio.trim().slice(0, 140) ||
        "Student portfolio";

      lines.push(
        `- [${profile.name}](${profileUrl}) ([Markdown](${markdownUrl}))${badges}: ${summary}`
      );
    }
  }

  return new NextResponse(`${lines.join("\n")}\n`, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
