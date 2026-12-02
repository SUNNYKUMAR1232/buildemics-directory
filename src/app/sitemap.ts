import type { MetadataRoute } from "next";
import { getAllPublicProfiles } from "@/lib/aeo";
import { getAppBaseUrl } from "@/types/profile";

export const dynamic = "force-dynamic";

/**
 * Generates the dynamic XML sitemap containing the directory homepage and all
 * consented, published student profile routes.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = getAppBaseUrl();
  const profiles = await getAllPublicProfiles();

  const entries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
  ];

  for (const profile of profiles) {
    entries.push({
      url: `${baseUrl}/students/${profile.slug}`,
      lastModified: new Date(profile.updatedAt),
      changeFrequency: "weekly",
      priority: profile.isFeaturedResearcher ? 0.9 : 0.8,
    });
  }

  return entries;
}
