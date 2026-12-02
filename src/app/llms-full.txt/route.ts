import { NextResponse } from "next/server";
import { buildProfileMarkdown, getAllPublicProfiles } from "@/lib/aeo";
import { getAppBaseUrl } from "@/types/profile";

export const dynamic = "force-dynamic";

/**
 * Serves the /llms-full.txt endpoint by concatenating structured Markdown
 * profiles for every consented, published student in the directory.
 */
export async function GET(): Promise<NextResponse> {
  const baseUrl = getAppBaseUrl();
  const profiles = await getAllPublicProfiles();

  const headerLines = [
    "# Buildemics Student Public Directory — Full Index",
    "",
    `> Source: ${baseUrl}`,
    `> Published Profiles: ${profiles.length}`,
    "",
  ];

  if (profiles.length === 0) {
    const emptyBody = `${headerLines.join("\n")}No public student profiles are currently published.\n`;
    return new NextResponse(emptyBody, {
      status: 200,
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "public, max-age=0, must-revalidate",
      },
    });
  }

  const compiledProfiles = profiles
    .map((profile) => buildProfileMarkdown(profile, baseUrl).trim())
    .join("\n\n---\n\n");

  const body = `${headerLines.join("\n")}---\n\n${compiledProfiles}\n`;

  return new NextResponse(body, {
    status: 200,
    headers: {
      "Content-Type": "text/plain; charset=utf-8",
      "Cache-Control": "public, max-age=0, must-revalidate",
    },
  });
}
