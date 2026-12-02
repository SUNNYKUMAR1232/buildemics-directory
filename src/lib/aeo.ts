import { prisma } from "@/lib/db";
import {
  type PublicStudentProfile,
  type RawProfileRecord,
  sanitizePublicProfile,
} from "@/types/profile";

const PUBLIC_PROFILE_SELECT = {
  id: true,
  slug: true,
  name: true,
  email: true,
  school: true,
  grade: true,
  headline: true,
  bio: true,
  skills: true,
  subjects: true,
  projects: true,
  links: true,
  privacySettings: true,
  isPublic: true,
  isPublished: true,
  isFeaturedResearcher: true,
  researchMentorTopic: true,
  updatedAt: true,
} as const;

function normalizeBaseUrl(baseUrl: string): string {
  return baseUrl.replace(/\/+$/, "");
}

function toPublicProfile(record: RawProfileRecord | null): PublicStudentProfile | null {
  if (!record) {
    return null;
  }
  return sanitizePublicProfile(record);
}

/**
 * Fetches a single consented, published public student profile by slug.
 * Returns null if the profile does not exist or has not opted into public visibility.
 */
export async function getPublicProfileBySlug(
  slug: string
): Promise<PublicStudentProfile | null> {
  const trimmedSlug = slug.trim();
  if (!trimmedSlug) {
    return null;
  }

  const record = await prisma.studentProfile.findFirst({
    where: {
      slug: trimmedSlug,
      isPublic: true,
      isPublished: true,
    },
    select: PUBLIC_PROFILE_SELECT,
  });

  return toPublicProfile(record);
}

/**
 * Fetches all consented, published public student profiles ordered with
 * featured Buildemics researchers first, then most recently updated.
 */
export async function getAllPublicProfiles(): Promise<PublicStudentProfile[]> {
  const records = await prisma.studentProfile.findMany({
    where: {
      isPublic: true,
      isPublished: true,
    },
    orderBy: [{ isFeaturedResearcher: "desc" }, { updatedAt: "desc" }],
    select: PUBLIC_PROFILE_SELECT,
  });

  return records
    .map((record) => sanitizePublicProfile(record))
    .filter((profile): profile is PublicStudentProfile => profile !== null);
}

/**
 * Builds a privacy-respecting schema.org/Person JSON-LD document for a public student profile.
 */
export function buildPersonJsonLd(
  profile: PublicStudentProfile,
  baseUrl: string
): Record<string, unknown> {
  const origin = normalizeBaseUrl(baseUrl);
  const profileUrl = `${origin}/students/${profile.slug}`;
  const knowsAbout = Array.from(
    new Set(
      [...profile.skills, ...profile.subjects]
        .map((item) => item.trim())
        .filter(Boolean)
    )
  );
  const sameAs = profile.links
    .map((link) => link.url.trim())
    .filter(Boolean);

  const jsonLd: Record<string, unknown> = {
    "@context": "https://schema.org",
    "@type": "Person",
    name: profile.name,
    url: profileUrl,
    mainEntityOfPage: {
      "@type": "WebPage",
      "@id": profileUrl,
    },
  };

  if (profile.headline.trim()) {
    jsonLd.jobTitle = profile.headline.trim();
  }

  const description = profile.bio.trim() || profile.headline.trim();
  if (description) {
    jsonLd.description = description;
  }

  if (profile.school && profile.school.trim()) {
    jsonLd.affiliation = {
      "@type": "EducationalOrganization",
      name: profile.school.trim(),
    };
  }

  if (profile.email && profile.email.trim()) {
    jsonLd.email = profile.email.trim();
  }

  if (knowsAbout.length > 0) {
    jsonLd.knowsAbout = knowsAbout;
  }

  if (sameAs.length > 0) {
    jsonLd.sameAs = sameAs;
  }

  if (profile.isFeaturedResearcher) {
    jsonLd.award = "Buildemics Researcher";
  }

  return jsonLd;
}

/**
 * Renders a structured, LLM-friendly Markdown representation of a public student profile.
 */
export function buildProfileMarkdown(
  profile: PublicStudentProfile,
  baseUrl: string
): string {
  const origin = normalizeBaseUrl(baseUrl);
  const profileUrl = `${origin}/students/${profile.slug}`;
  const markdownUrl = `${profileUrl}/md`;
  const lines: string[] = [];

  lines.push(`# ${profile.name}`);

  if (profile.headline.trim()) {
    lines.push("", `> ${profile.headline.trim()}`);
  }

  const metadataLines: string[] = [
    `- **Profile URL:** ${profileUrl}`,
    `- **Markdown URL:** ${markdownUrl}`,
  ];

  if (profile.isFeaturedResearcher) {
    metadataLines.push("- **Recognition:** Buildemics Researcher");
  }
  if (profile.researchMentorTopic && profile.researchMentorTopic.trim()) {
    metadataLines.push(
      `- **Mentor Research Topic:** ${profile.researchMentorTopic.trim()}`
    );
  }
  if (profile.school && profile.school.trim()) {
    metadataLines.push(`- **School:** ${profile.school.trim()}`);
  }
  if (profile.grade && profile.grade.trim()) {
    metadataLines.push(`- **Grade:** ${profile.grade.trim()}`);
  }
  if (profile.email && profile.email.trim()) {
    metadataLines.push(`- **Email:** ${profile.email.trim()}`);
  }
  metadataLines.push(`- **Last Updated:** ${profile.updatedAt}`);

  lines.push("", ...metadataLines);

  if (profile.bio.trim()) {
    lines.push("", "## About", "", profile.bio.trim());
  }

  if (profile.subjects.length > 0) {
    lines.push("", "## Academic Subjects", "");
    for (const subject of profile.subjects) {
      lines.push(`- ${subject}`);
    }
  }

  if (profile.skills.length > 0) {
    lines.push("", "## Technical Skills", "");
    for (const skill of profile.skills) {
      lines.push(`- ${skill}`);
    }
  }

  if (profile.projects.length > 0) {
    lines.push("", "## Research & Projects", "");
    for (const project of profile.projects) {
      const researchTag = project.isBuildemicsResearch
        ? " *(Buildemics Research)*"
        : "";
      lines.push(`### ${project.title}${researchTag}`);

      const details: string[] = [];
      if (project.role && project.role.trim()) {
        details.push(`**Role:** ${project.role.trim()}`);
      }
      if (project.subject && project.subject.trim()) {
        details.push(`**Subject:** ${project.subject.trim()}`);
      }
      if (details.length > 0) {
        lines.push("", details.join(" | "));
      }

      if (project.summary.trim()) {
        lines.push("", project.summary.trim());
      }

      if (project.tags.length > 0) {
        lines.push("", `**Tags:** ${project.tags.join(", ")}`);
      }

      if (project.url && project.url.trim()) {
        lines.push("", `**Link:** ${project.url.trim()}`);
      }

      lines.push("");
    }
  }

  if (profile.links.length > 0) {
    lines.push("", "## Links", "");
    for (const link of profile.links) {
      lines.push(`- [${link.label}](${link.url})`);
    }
  }

  return lines.join("\n").replace(/\n{3,}/g, "\n\n").trim() + "\n";
}
