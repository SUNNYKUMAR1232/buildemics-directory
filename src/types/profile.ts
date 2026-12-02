import { z } from "zod";

export const ProjectItemSchema = z.object({
  title: z.string().min(1).max(160),
  summary: z.string().min(1).max(800),
  role: z.string().max(120).optional().nullable(),
  subject: z.string().max(80).optional().nullable(),
  url: z.string().url().optional().nullable().or(z.literal("")),
  tags: z.array(z.string().max(40)).max(8).default([]),
  isBuildemicsResearch: z.boolean().default(false),
});

export const ProfileLinkSchema = z.object({
  label: z.string().min(1).max(60),
  url: z.string().url(),
});

export const PrivacySettingsSchema = z.object({
  hideSchool: z.boolean().default(false),
  hideEmail: z.boolean().default(true),
  hideGrade: z.boolean().default(false),
});

export const GeneratedProfileDraftSchema = z.object({
  name: z.string().min(1).max(120),
  school: z.string().max(160).nullable().optional(),
  grade: z.string().max(40).nullable().optional(),
  headline: z.string().min(1).max(220),
  bio: z.string().max(1200).default(""),
  skills: z.array(z.string().max(50)).max(20).default([]),
  subjects: z.array(z.string().max(50)).max(10).default([]),
  projects: z.array(ProjectItemSchema).max(12).default([]),
  links: z.array(ProfileLinkSchema).max(10).default([]),
  researchMentorTopic: z.string().max(180).nullable().optional(),
});

export const ProfileUpdateInputSchema = GeneratedProfileDraftSchema.extend({
  email: z.string().email().nullable().optional(),
  privacySettings: PrivacySettingsSchema.default({
    hideSchool: false,
    hideEmail: true,
    hideGrade: false,
  }),
  isPublished: z.boolean().optional(),
});

export type ProjectItem = z.infer<typeof ProjectItemSchema>;
export type ProfileLink = z.infer<typeof ProfileLinkSchema>;
export type PrivacySettings = z.infer<typeof PrivacySettingsSchema>;
export type GeneratedProfileDraft = z.infer<typeof GeneratedProfileDraftSchema>;
export type ProfileUpdateInput = z.infer<typeof ProfileUpdateInputSchema>;

export interface PublicStudentProfile {
  id: string;
  slug: string;
  name: string;
  email: string | null;
  school: string | null;
  grade: string | null;
  headline: string;
  bio: string;
  skills: string[];
  subjects: string[];
  projects: ProjectItem[];
  links: ProfileLink[];
  isFeaturedResearcher: boolean;
  researchMentorTopic: string | null;
  updatedAt: string;
}

export interface RawProfileRecord {
  id: string;
  slug: string;
  name: string;
  email: string | null;
  school: string | null;
  grade: string | null;
  headline: string;
  bio: string;
  skills: unknown;
  subjects: unknown;
  projects: unknown;
  links: unknown;
  privacySettings: unknown;
  isPublic: boolean;
  isPublished: boolean;
  isFeaturedResearcher: boolean;
  researchMentorTopic: string | null;
  updatedAt: Date | string;
}

/**
 * Strips private fields and enforces strict opt-in consent before any
 * profile leaves the server for public directory, SSR, JSON-LD, or llms.txt.
 */
export function sanitizePublicProfile(
  record: RawProfileRecord
): PublicStudentProfile | null {
  if (!record.isPublic || !record.isPublished) {
    return null;
  }

  const parsedPrivacy = PrivacySettingsSchema.safeParse(record.privacySettings);
  const privacy: PrivacySettings = parsedPrivacy.success
    ? parsedPrivacy.data
    : { hideSchool: false, hideEmail: true, hideGrade: false };

  const skills = Array.isArray(record.skills)
    ? record.skills.filter((item): item is string => typeof item === "string")
    : [];
  const subjects = Array.isArray(record.subjects)
    ? record.subjects.filter((item): item is string => typeof item === "string")
    : [];
  const projects = z.array(ProjectItemSchema).safeParse(record.projects);
  const links = z.array(ProfileLinkSchema).safeParse(record.links);

  return {
    id: record.id,
    slug: record.slug,
    name: record.name,
    email: privacy.hideEmail ? null : record.email,
    school: privacy.hideSchool ? null : record.school,
    grade: privacy.hideGrade ? null : record.grade,
    headline: record.headline,
    bio: record.bio,
    skills,
    subjects,
    projects: projects.success ? projects.data : [],
    links: links.success ? links.data : [],
    isFeaturedResearcher: record.isFeaturedResearcher,
    researchMentorTopic: record.researchMentorTopic,
    updatedAt:
      record.updatedAt instanceof Date
        ? record.updatedAt.toISOString()
        : String(record.updatedAt),
  };
}

/**
 * Produces a clean, URL-safe slug from a student name.
 */
export function slugifyName(input: string): string {
  const base = input
    .toLowerCase()
    .trim()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return base || "buildemics-student";
}

/**
 * Resolves the canonical base URL for SSR metadata, JSON-LD, sitemap, and llms.txt.
 */
export function getAppBaseUrl(): string {
  const envUrl =
    process.env.APP_URL ||
    process.env.NEXT_PUBLIC_APP_URL ||
    (process.env.VERCEL_URL ? `https://${process.env.VERCEL_URL}` : "");
  return (envUrl || "http://localhost:3000").replace(/\/+$/, "");
}
