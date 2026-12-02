import {
  GeneratedProfileDraftSchema,
  type GeneratedProfileDraft,
  type ProfileLink,
  type ProjectItem,
} from "@/types/profile";

export interface GroundingGuardInput {
  candidateDraft: {
    name: string;
    school?: string | null;
    grade?: string | null;
    headline: string;
    bio?: string;
    skills?: string[];
    subjects?: string[];
    projects?: Array<{
      title: string;
      summary: string;
      role?: string | null;
      subject?: string | null;
      url?: string | null;
      tags?: string[];
      isBuildemicsResearch?: boolean;
    }>;
    links?: Array<{
      label: string;
      url: string;
    }>;
    researchMentorTopic?: string | null;
  };
  rawSourceText: string;
  fallbackName: string;
}

export interface GroundingGuardResult {
  draft: GeneratedProfileDraft;
  warnings: string[];
  redactions: string[];
}

const PHONE_REGEX =
  /(?:\+\d{1,3}[\s.-]?)?(?:\(\d{3}\)|\b\d{3})[\s.-]?\d{3}[\s.-]?\d{4}\b/g;

const SSN_REGEX = /\b\d{3}-\d{2}-\d{4}\b/g;

const STREET_ADDRESS_REGEX =
  /\b\d{1,5}\s+(?:[NSEW]\.?\s+)?(?:[A-Za-z0-9.'-]+\s+){1,4}(?:Street|St\.?|Avenue|Ave\.?|Road|Rd\.?|Boulevard|Blvd\.?|Lane|Ln\.?|Drive|Dr\.?|Court|Ct\.?|Way|Place|Pl\.?|Circle|Cir\.?|Parkway|Pkwy\.?)(?:\s*,?\s*(?:Apt|Apartment|Suite|Ste|Unit|#)\s*[A-Za-z0-9-]+)?(?:\s*,\s*[A-Za-z\s]+,\s*[A-Z]{2}(?:\s+\d{5}(?:-\d{4})?)?)?\b/gi;

const EMAIL_REGEX = /\b[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}\b/g;

const GENERIC_SCHOOL_WORDS = new Set([
  "high",
  "school",
  "academy",
  "prep",
  "preparatory",
  "charter",
  "magnet",
  "secondary",
  "stem",
  "day",
  "the",
  "and",
  "for",
  "of",
]);

function stripPiiFromText(
  text: string,
  fieldName: string,
  redactions: string[]
): string {
  if (!text) return "";

  let sanitized = text;

  if (PHONE_REGEX.test(sanitized)) {
    PHONE_REGEX.lastIndex = 0;
    sanitized = sanitized.replace(PHONE_REGEX, "");
    redactions.push(`Redacted phone number from ${fieldName}.`);
  }

  if (SSN_REGEX.test(sanitized)) {
    SSN_REGEX.lastIndex = 0;
    sanitized = sanitized.replace(SSN_REGEX, "");
    redactions.push(`Redacted sensitive identifier from ${fieldName}.`);
  }

  if (STREET_ADDRESS_REGEX.test(sanitized)) {
    STREET_ADDRESS_REGEX.lastIndex = 0;
    sanitized = sanitized.replace(STREET_ADDRESS_REGEX, "");
    redactions.push(`Redacted street address from ${fieldName}.`);
  }

  if (EMAIL_REGEX.test(sanitized)) {
    EMAIL_REGEX.lastIndex = 0;
    sanitized = sanitized.replace(EMAIL_REGEX, "");
    redactions.push(`Redacted email address from ${fieldName}.`);
  }

  return sanitized
    .replace(/\(\s*\)/g, "")
    .replace(/\s+([.,;!?])/g, "$1")
    .replace(/([.,;])\s*[.,;]+/g, "$1")
    .replace(/\s{2,}/g, " ")
    .trim();
}

function normalizePublicUrl(rawUrl: string | null | undefined): string | null {
  const trimmed = rawUrl?.trim();
  if (!trimmed) return null;

  let candidate = trimmed;
  if (/^(?:www\.|github\.com\/|linkedin\.com\/)/i.test(candidate)) {
    candidate = `https://${candidate}`;
  }

  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return null;
    }

    const hostname = parsed.hostname.toLowerCase();
    if (
      !hostname.includes(".") ||
      hostname === "localhost" ||
      hostname === "127.0.0.1" ||
      hostname === "0.0.0.0" ||
      hostname.endsWith(".local")
    ) {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

function isSchoolGrounded(school: string, rawSourceText: string): boolean {
  if (!rawSourceText.trim()) return false;
  const lowerSource = rawSourceText.toLowerCase();
  if (lowerSource.includes(school.toLowerCase())) {
    return true;
  }

  const distinctiveTokens = school
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, " ")
    .split(/\s+/)
    .filter((token) => token.length >= 3 && !GENERIC_SCHOOL_WORDS.has(token));

  if (distinctiveTokens.length === 0) {
    return false;
  }

  return distinctiveTokens.some((token) => lowerSource.includes(token));
}

function isGradeGrounded(grade: string, rawSourceText: string): boolean {
  if (!rawSourceText.trim()) return false;
  const lowerSource = rawSourceText.toLowerCase();
  const numberMatch = grade.match(/\b(9|10|11|12)\b/);

  if (numberMatch?.[1]) {
    const num = numberMatch[1];
    const standingByNum: Record<string, string> = {
      "9": "freshman",
      "10": "sophomore",
      "11": "junior",
      "12": "senior",
    };
    return (
      new RegExp(`\\b${num}(?:th|st|nd|rd)?\\b`, "i").test(lowerSource) ||
      lowerSource.includes(standingByNum[num])
    );
  }

  return lowerSource.includes(grade.toLowerCase());
}

function dedupeCappedStrings(
  items: string[] | undefined,
  maxItems: number,
  maxLen: number
): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const raw of items ?? []) {
    const clean = raw.trim().slice(0, maxLen).trim();
    const key = clean.toLowerCase();
    if (!clean || seen.has(key)) continue;
    seen.add(key);
    result.push(clean);
    if (result.length >= maxItems) break;
  }

  return result;
}

/**
 * Nano-Agent 4: Validates the candidate profile draft against GeneratedProfileDraftSchema,
 * normalizes/filters invalid URLs, verifies strict grounding for school/grade, and strips
 * accidental PII (phone numbers, street addresses, emails) from public copy fields.
 */
export function enforceGroundingGuard(
  input: GroundingGuardInput
): GroundingGuardResult {
  const warnings: string[] = [];
  const redactions: string[] = [];
  const { candidateDraft, rawSourceText, fallbackName } = input;

  const cleanName = (
    stripPiiFromText(candidateDraft.name, "name", redactions) ||
    fallbackName.trim() ||
    "Buildemics Student"
  ).slice(0, 120);

  let cleanSchool = candidateDraft.school?.trim().slice(0, 160) || null;
  if (cleanSchool && rawSourceText.trim() && !isSchoolGrounded(cleanSchool, rawSourceText)) {
    warnings.push(
      `Removed ungrounded school "${cleanSchool}" because it was not found in source text.`
    );
    cleanSchool = null;
  }

  let cleanGrade = candidateDraft.grade?.trim().slice(0, 40) || null;
  if (cleanGrade && rawSourceText.trim() && !isGradeGrounded(cleanGrade, rawSourceText)) {
    warnings.push(
      `Removed ungrounded grade "${cleanGrade}" because it was not found in source text.`
    );
    cleanGrade = null;
  }

  const rawHeadline = stripPiiFromText(
    candidateDraft.headline,
    "headline",
    redactions
  );
  const cleanHeadline = (
    rawHeadline || "Buildemics Student Researcher"
  ).slice(0, 220);

  const cleanBio = stripPiiFromText(
    candidateDraft.bio ?? "",
    "bio",
    redactions
  ).slice(0, 1200);

  const cleanTopic = candidateDraft.researchMentorTopic
    ? stripPiiFromText(
        candidateDraft.researchMentorTopic,
        "researchMentorTopic",
        redactions
      ).slice(0, 180) || null
    : null;

  const cleanSkills = dedupeCappedStrings(candidateDraft.skills, 20, 50);
  const cleanSubjects = dedupeCappedStrings(candidateDraft.subjects, 10, 50);

  const cleanLinks: ProfileLink[] = [];
  const seenLinkUrls = new Set<string>();
  for (const link of candidateDraft.links ?? []) {
    const normalizedUrl = normalizePublicUrl(link.url);
    if (!normalizedUrl) {
      warnings.push(`Filtered invalid profile link URL: "${link.url}"`);
      continue;
    }
    if (seenLinkUrls.has(normalizedUrl)) continue;
    seenLinkUrls.add(normalizedUrl);

    const label = (link.label?.trim() || "Link").slice(0, 60);
    cleanLinks.push({ label, url: normalizedUrl });
    if (cleanLinks.length >= 10) break;
  }

  const cleanProjects: ProjectItem[] = [];
  for (const project of candidateDraft.projects ?? []) {
    const title = stripPiiFromText(
      project.title,
      "project title",
      redactions
    ).slice(0, 160);
    const summary = stripPiiFromText(
      project.summary,
      `project summary (${project.title})`,
      redactions
    ).slice(0, 800);

    if (!title || !summary) continue;

    let projectUrl: string | null = null;
    if (project.url) {
      const normalized = normalizePublicUrl(project.url);
      if (normalized) {
        projectUrl = normalized;
      } else {
        warnings.push(
          `Cleared invalid URL on project "${title}": "${project.url}"`
        );
      }
    }

    cleanProjects.push({
      title,
      summary,
      role: project.role?.trim().slice(0, 120) || null,
      subject: project.subject?.trim().slice(0, 80) || null,
      url: projectUrl,
      tags: dedupeCappedStrings(project.tags, 8, 40),
      isBuildemicsResearch: Boolean(project.isBuildemicsResearch),
    });

    if (cleanProjects.length >= 12) break;
  }

  const candidate: GeneratedProfileDraft = {
    name: cleanName,
    school: cleanSchool,
    grade: cleanGrade,
    headline: cleanHeadline,
    bio: cleanBio,
    skills: cleanSkills,
    subjects: cleanSubjects,
    projects: cleanProjects,
    links: cleanLinks,
    researchMentorTopic: cleanTopic,
  };

  const validated = GeneratedProfileDraftSchema.parse(candidate);

  return {
    draft: validated,
    warnings: Array.from(new Set(warnings)),
    redactions: Array.from(new Set(redactions)),
  };
}
