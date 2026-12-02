import type { MetadataRoute } from "next";
import { getAppBaseUrl } from "@/types/profile";

const ALLOWED_PATHS = ["/", "/students/"];
const DISALLOWED_PATHS = ["/dashboard", "/admin", "/login", "/api/"];
const CRAWLER_USER_AGENTS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "PerplexityBot",
  "Google-Extended",
  "ClaudeBot",
  "Applebot-Extended",
  "*",
];

/**
 * Configures search engine and AI crawler permissions while keeping private
 * authenticated portals and API routes disallowed.
 */
export default function robots(): MetadataRoute.Robots {
  const baseUrl = getAppBaseUrl();

  return {
    rules: CRAWLER_USER_AGENTS.map((userAgent) => ({
      userAgent,
      allow: ALLOWED_PATHS,
      disallow: DISALLOWED_PATHS,
    })),
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
