import { z } from "zod";
import {
  callStructuredJsonLLM,
  type PipelineExecutionMode,
} from "@/lib/ai/llmClient";

export const ExtractedProjectSchema = z.object({
  title: z.string().min(1).max(160),
  notes: z.string().min(1).max(1200),
  role: z.string().max(120).nullable().optional(),
  subject: z.string().max(80).nullable().optional(),
  url: z.string().max(500).nullable().optional(),
  tags: z.array(z.string().max(40)).max(8).default([]),
  isBuildemicsResearch: z.boolean().default(false),
});

export const ExtractedLinkSchema = z.object({
  label: z.string().min(1).max(60),
  url: z.string().min(1).max(500),
});

export const ExtractedFactsSchema = z.object({
  name: z.string().min(1).max(120),
  school: z.string().max(160).nullable().optional(),
  grade: z.string().max(40).nullable().optional(),
  email: z.string().max(160).nullable().optional(),
  rawSkills: z.array(z.string().max(60)).max(30).default([]),
  subjects: z.array(z.string().max(60)).max(15).default([]),
  projects: z.array(ExtractedProjectSchema).max(12).default([]),
  links: z.array(ExtractedLinkSchema).max(12).default([]),
  researchMentorTopic: z.string().max(180).nullable().optional(),
});

export type ExtractedProject = z.infer<typeof ExtractedProjectSchema>;
export type ExtractedLink = z.infer<typeof ExtractedLinkSchema>;
export type ExtractedFacts = z.infer<typeof ExtractedFactsSchema>;

export interface FactExtractorInput {
  fallbackName: string;
  rawSourceText: string;
}

export interface FactExtractorResult {
  facts: ExtractedFacts;
  mode: PipelineExecutionMode;
  warnings: string[];
}

const KNOWN_SKILL_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: "Python", regex: /\bpython3?\b/i },
  { label: "TypeScript", regex: /\btypescript\b/i },
  { label: "JavaScript", regex: /\bjavascript\b/i },
  { label: "React", regex: /\breact(?:\.js|js)?\b/i },
  { label: "Next.js", regex: /\bnext(?:\.js|js)\b/i },
  { label: "Node.js", regex: /\bnode(?:\.js|js)\b/i },
  { label: "PyTorch", regex: /\bpytorch\b/i },
  { label: "TensorFlow", regex: /\btensorflow\b/i },
  { label: "scikit-learn", regex: /\bscikit-learn|sklearn\b/i },
  { label: "Machine Learning", regex: /\bmachine learning\b/i },
  { label: "Deep Learning", regex: /\bdeep learning\b/i },
  { label: "NLP", regex: /\bnatural language processing|\bnlp\b/i },
  { label: "Computer Vision", regex: /\bcomputer vision\b/i },
  { label: "Climate Modeling", regex: /\bclimate model(?:ing|ling)\b/i },
  { label: "Data Analysis", regex: /\bdata analy(?:sis|tics)\b/i },
  { label: "Bioinformatics", regex: /\bbioinformatics\b/i },
  { label: "CRISPR", regex: /\bcrispr\b/i },
  { label: "Arduino", regex: /\barduino\b/i },
  { label: "Raspberry Pi", regex: /\braspberry pi\b/i },
  { label: "ESP32", regex: /\besp32\b/i },
  { label: "ROS", regex: /\bros2?\b/i },
  { label: "CAD", regex: /\b(?:cad|fusion\s*360|solidworks|onshape)\b/i },
  { label: "SQL", regex: /\b(?:postgresql|postgres|sqlite|mysql|sql)\b/i },
  { label: "Tailwind CSS", regex: /\btailwind(?:\s*css)?\b/i },
  { label: "GIS", regex: /\b(?:qgis|arcgis|gis)\b/i },
  { label: "MATLAB", regex: /\bmatlab\b/i },
  { label: "LaTeX", regex: /\blatex\b/i },
  { label: "Git", regex: /\bgit\b/i },
  { label: "C++", regex: /(?:^|\s)c\+\+(?:\s|$|,|;)/i },
  { label: "Java", regex: /\bjava\b/i },
  { label: "Rust", regex: /\brust\b/i },
  { label: "Pandas", regex: /\bpandas\b/i },
  { label: "NumPy", regex: /\bnumpy\b/i },
  { label: "Figma", regex: /\bfigma\b/i },
];

const KNOWN_SUBJECT_PATTERNS: ReadonlyArray<{ label: string; regex: RegExp }> = [
  { label: "Climate Science", regex: /\bclimate\s*(?:science|change|modeling|data)?\b/i },
  { label: "Environmental Science", regex: /\benvironmental\s*(?:science|engineering|monitoring)\b/i },
  { label: "Artificial Intelligence", regex: /\b(?:artificial intelligence|machine learning|deep learning|neural network)\b/i },
  { label: "Computational Biology", regex: /\b(?:computational biology|bioinformatics|genomics)\b/i },
  { label: "Molecular Biology", regex: /\b(?:molecular biology|genetics|crispr|microbiome)\b/i },
  { label: "Robotics", regex: /\b(?:robotics|mechatronics|autonomous|drone)\b/i },
  { label: "Computer Science", regex: /\b(?:computer science|software engineering|algorithms|distributed systems)\b/i },
  { label: "Data Science", regex: /\b(?:data science|statistical modeling|predictive analytics)\b/i },
  { label: "Neuroscience", regex: /\b(?:neuroscience|neurobiology|eeg|brain-computer)\b/i },
  { label: "Physics", regex: /\b(?:physics|quantum|photonics|optics)\b/i },
  { label: "Astrophysics", regex: /\b(?:astrophysics|astronomy|exoplanet|orbital)\b/i },
  { label: "Biomedical Science", regex: /\b(?:biomedical|epidemiology|public health|clinical)\b/i },
  { label: "Civic Tech & Policy", regex: /\b(?:civic tech|public policy|urban planning|accessibility)\b/i },
];

const SECTION_HEADER_REGEX =
  /^(?:#+\s*)?(skills|technical skills|core skills|technologies|tools|programming languages|projects|selected projects|research(?:\s+projects?)?|buildemics research|experience|education|coursework|relevant coursework|subjects|research interests|interests|links|publications)\s*(?::(.*))?$/i;

const BULLET_PREFIX_REGEX = /^(?:[-*•◦▪‣]|\d+[.)])\s+/;

const ARTIFACT_HEADER_REGEX =
  /^\[(RESUME_PDF|PROJECT_LINK|PROJECT_NOTE|PROJECT_FILE)\]\s+(.+?)(?:\s+\((https?:\/\/[^)\s]+)\))?$/;

const SCHOOL_REGEX =
  /\b([A-Z][A-Za-z0-9'&.-]+(?:\s+(?:of|for|and|the|[A-Z][A-Za-z0-9'&.-]+)){0,6}\s+(?:High School|Preparatory School|Prep School|Prep|Academy|Magnet School|Charter School|Secondary School|STEM School|Day School))\b/;

function cleanBullet(line: string): string {
  return line.replace(BULLET_PREFIX_REGEX, "").trim();
}

function inferLinkLabel(url: string, fallbackLabel?: string): string {
  try {
    const host = new URL(url).hostname.toLowerCase();
    if (host.includes("github.com")) return "GitHub";
    if (host.includes("linkedin.com")) return "LinkedIn";
    if (host.includes("scholar.google.")) return "Google Scholar";
    if (host.includes("kaggle.com")) return "Kaggle";
    if (host.includes("arxiv.org")) return "arXiv";
    if (host.includes("huggingface.co")) return "Hugging Face";
    if (host.includes("devpost.com")) return "Devpost";
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "Video Demo";
    if (host.includes("docs.google.com") || host.includes("drive.google.com")) {
      return "Research Document";
    }
    if (fallbackLabel) {
      return fallbackLabel.slice(0, 60);
    }
    return "Project Link";
  } catch {
    return fallbackLabel?.slice(0, 60) || "Link";
  }
}

function extractUrls(text: string): ExtractedLink[] {
  const matches = text.match(/https?:\/\/[^\s)\]>,"']+/gi) ?? [];
  const seen = new Set<string>();
  const links: ExtractedLink[] = [];

  for (const rawMatch of matches) {
    const cleaned = rawMatch.replace(/[.,;:!?]+$/, "");
    try {
      const parsed = new URL(cleaned);
      if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
        continue;
      }
      const normalized = parsed.toString();
      if (seen.has(normalized)) {
        continue;
      }
      seen.add(normalized);
      links.push({
        label: inferLinkLabel(normalized),
        url: normalized,
      });
    } catch {
      // Skip malformed URLs
    }
  }

  return links.slice(0, 12);
}

function extractEmail(text: string): string | null {
  const match = text.match(/[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/);
  return match ? match[0].toLowerCase() : null;
}

const NON_NAME_TITLE_WORDS = new Set([
  "resume",
  "cv",
  "curriculum",
  "vitae",
  "portfolio",
  "profile",
  "summary",
  "objective",
  "student",
  "researcher",
  "fellow",
  "engineer",
  "developer",
  "scientist",
  "intern",
  "builder",
  "buildemics",
  "biology",
  "chemistry",
  "physics",
  "computer",
  "science",
  "climate",
  "data",
]);

function extractName(lines: string[], fallbackName: string): string {
  const cleanFallback = fallbackName.trim() || "Buildemics Student";
  const fallbackLower = cleanFallback.toLowerCase();

  for (const line of lines.slice(0, 10)) {
    const trimmed = line.trim();
    if (!trimmed || ARTIFACT_HEADER_REGEX.test(trimmed)) {
      continue;
    }

    const explicitMatch = trimmed.match(/^(?:Name|Student)\s*:\s*(.+)$/i);
    if (explicitMatch?.[1]) {
      const candidate = explicitMatch[1].trim();
      if (candidate.length >= 2 && candidate.length <= 80) {
        return candidate;
      }
    }

    if (trimmed.toLowerCase() === fallbackLower) {
      return trimmed.slice(0, 120);
    }

    if (
      trimmed.includes("@") ||
      /https?:\/\//i.test(trimmed) ||
      /\d{3}/.test(trimmed) ||
      SECTION_HEADER_REGEX.test(trimmed) ||
      SCHOOL_REGEX.test(trimmed) ||
      /\bgrade\s*(?:9|10|11|12)\b/i.test(trimmed)
    ) {
      continue;
    }

    const words = trimmed.split(/\s+/);
    const looksLikePersonName =
      words.length >= 2 &&
      words.length <= 4 &&
      words.every(
        (word) =>
          /^[A-Z][A-Za-z'.-]+$/.test(word) &&
          !NON_NAME_TITLE_WORDS.has(word.toLowerCase())
      );

    if (looksLikePersonName) {
      return trimmed.slice(0, 120);
    }
  }

  return cleanFallback.slice(0, 120);
}

function extractGrade(text: string): string | null {
  const explicitGrade = text.match(/\bGrade\s*(9|10|11|12)\b/i);
  if (explicitGrade?.[1]) {
    return `Grade ${explicitGrade[1]}`;
  }

  const ordinalGrade = text.match(/\b(9|10|11|12)(?:th|st|nd|rd)\s+grade\b/i);
  if (ordinalGrade?.[1]) {
    return `Grade ${ordinalGrade[1]}`;
  }

  const standingMap: Record<string, string> = {
    freshman: "Grade 9",
    sophomore: "Grade 10",
    junior: "Grade 11",
    senior: "Grade 12",
  };
  const standingMatch = text.match(
    /\b(?:high\s+school\s+|rising\s+)?(freshman|sophomore|junior|senior)\b/i
  );
  if (standingMatch?.[1]) {
    return standingMap[standingMatch[1].toLowerCase()] ?? null;
  }

  return null;
}

function extractSchool(lines: string[]): string | null {
  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed || ARTIFACT_HEADER_REGEX.test(trimmed)) {
      continue;
    }

    const explicitSchool = trimmed.match(/^(?:High\s+)?School\s*:\s*(.+)$/i);
    if (explicitSchool?.[1]) {
      const cleaned = explicitSchool[1]
        .split(/[|•]/)[0]
        .replace(/,\s*(?:Grade\s*\d+|Class of \d{4}).*$/i, "")
        .trim();
      if (cleaned.length >= 3 && cleaned.length <= 160) {
        return cleaned;
      }
    }

    const schoolMatch = trimmed.match(SCHOOL_REGEX);
    if (schoolMatch?.[1]) {
      return schoolMatch[1].trim().slice(0, 160);
    }
  }

  return null;
}

function splitSkillTokens(raw: string): string[] {
  return raw
    .split(/[,|;•·]/)
    .map((token) =>
      token
        .replace(BULLET_PREFIX_REGEX, "")
        .replace(/^(?:languages?|frameworks?|tools?|libraries?|technologies?)\s*:\s*/i, "")
        .trim()
    )
    .filter((token) => token.length >= 1 && token.length <= 48 && !/^https?:\/\//i.test(token));
}

function dedupeStrings(items: string[], maxCount: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of items) {
    const trimmed = item.trim();
    const key = trimmed.toLowerCase();
    if (!trimmed || seen.has(key)) {
      continue;
    }
    seen.add(key);
    result.push(trimmed);
    if (result.length >= maxCount) {
      break;
    }
  }

  return result;
}

function parseArtifactProjects(rawSourceText: string): {
  projects: ExtractedProject[];
  links: ExtractedLink[];
} {
  const blocks = rawSourceText.split(/\n\s*---\s*\n/);
  const projects: ExtractedProject[] = [];
  const links: ExtractedLink[] = [];

  for (const block of blocks) {
    const trimmedBlock = block.trim();
    if (!trimmedBlock) continue;

    const lines = trimmedBlock.split(/\r?\n/);
    const firstLine = lines[0]?.trim() ?? "";
    const match = firstLine.match(ARTIFACT_HEADER_REGEX);
    if (!match) continue;

    const artifactType = match[1];
    const title = match[2].trim().slice(0, 160);
    const sourceUrl = match[3]?.trim() ?? null;

    if (sourceUrl) {
      links.push({
        label: inferLinkLabel(sourceUrl, title),
        url: sourceUrl,
      });
    }

    if (artifactType === "RESUME_PDF") {
      continue;
    }

    const body = lines
      .slice(1)
      .join(" ")
      .replace(/\bStudent Note:\s*/i, "")
      .replace(/\s+/g, " ")
      .trim();

    if (!title) continue;

    const notes = body || `Project artifact titled "${title}".`;
    const isBuildemicsResearch = /\bbuildemics\b|\bresearch\s+fellow|\bmentored\s+research\b/i.test(
      `${title} ${notes}`
    );

    projects.push({
      title,
      notes: notes.slice(0, 1200),
      role: isBuildemicsResearch ? "Student Researcher" : null,
      subject: null,
      url: sourceUrl,
      tags: [],
      isBuildemicsResearch,
    });
  }

  return { projects, links };
}

function parseProjectLines(lines: string[]): ExtractedProject[] {
  const projects: ExtractedProject[] = [];
  let currentTitle: string | null = null;
  let currentNotes: string[] = [];

  const flushCurrent = () => {
    if (!currentTitle) return;
    const notesText = currentNotes.join(" ").replace(/\s+/g, " ").trim();
    const combined = `${currentTitle} ${notesText}`;
    const urlMatch = combined.match(/https?:\/\/[^\s)\]>,"']+/i);
    const cleanTitle = currentTitle
      .replace(/https?:\/\/[^\s)\]>,"']+/gi, "")
      .replace(/[|—-]\s*$/, "")
      .trim()
      .slice(0, 160);

    if (cleanTitle) {
      const isBuildemicsResearch =
        /\bbuildemics\b|\bresearch\s+mentor|\bmentored\s+research\b/i.test(combined);
      projects.push({
        title: cleanTitle,
        notes: (notesText || cleanTitle).slice(0, 1200),
        role: isBuildemicsResearch ? "Student Researcher" : null,
        subject: null,
        url: urlMatch ? urlMatch[0].replace(/[.,;:!?]+$/, "") : null,
        tags: [],
        isBuildemicsResearch,
      });
    }

    currentTitle = null;
    currentNotes = [];
  };

  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed) {
      flushCurrent();
      continue;
    }

    const isBullet = BULLET_PREFIX_REGEX.test(trimmed);
    const cleaned = cleanBullet(trimmed);

    if (!isBullet) {
      const colonSplit = cleaned.match(/^([^:]{3,80}):\s+(.{8,})$/);
      if (colonSplit) {
        flushCurrent();
        currentTitle = colonSplit[1].trim();
        currentNotes.push(colonSplit[2].trim());
        continue;
      }

      if (!currentTitle || currentNotes.length > 0) {
        flushCurrent();
        currentTitle = cleaned;
        continue;
      }
    }

    if (isBullet && !currentTitle) {
      const dashSplit = cleaned.match(/^([^:—-]{3,75})\s*[—:-]\s+(.{8,})$/);
      if (dashSplit) {
        currentTitle = dashSplit[1].trim();
        currentNotes.push(dashSplit[2].trim());
      } else {
        currentTitle = cleaned.slice(0, 80);
        currentNotes.push(cleaned);
      }
      continue;
    }

    currentNotes.push(cleaned);
  }

  flushCurrent();
  return projects;
}

function extractResearchTopic(
  lines: string[],
  projects: ExtractedProject[]
): string | null {
  for (const line of lines) {
    const match = line
      .trim()
      .match(
        /^(?:Buildemics\s+Research(?:\s+Topic)?|Research\s+(?:Mentor\s+)?Topic|Mentor\s+Topic)\s*:\s*(.+)$/i
      );
    if (match?.[1]) {
      return match[1].trim().slice(0, 180);
    }
  }

  const mentoredProject = projects.find((project) => project.isBuildemicsResearch);
  if (mentoredProject) {
    return mentoredProject.title.slice(0, 180);
  }

  return null;
}

/**
 * Deterministic heuristic extractor used when LLM API keys are absent or unavailable.
 * Extracts strictly grounded facts without inventing missing schools or grades.
 */
export function extractFactsHeuristic(
  input: FactExtractorInput
): ExtractedFacts {
  const source = input.rawSourceText.trim();
  const fallbackName = input.fallbackName.trim() || "Buildemics Student";

  if (!source) {
    return {
      name: fallbackName.slice(0, 120),
      school: null,
      grade: null,
      email: null,
      rawSkills: [],
      subjects: [],
      projects: [],
      links: [],
      researchMentorTopic: null,
    };
  }

  const lines = source.split(/\r?\n/);
  const name = extractName(lines, fallbackName);
  const email = extractEmail(source);
  const grade = extractGrade(source);
  const school = extractSchool(lines);

  const skillCandidates: string[] = [];
  const subjectCandidates: string[] = [];
  const projectSectionLines: string[] = [];

  let activeSection = "";
  for (const rawLine of lines) {
    const trimmed = rawLine.trim();
    if (!trimmed || trimmed === "---") {
      if (activeSection === "projects") {
        projectSectionLines.push("");
      }
      continue;
    }

    if (ARTIFACT_HEADER_REGEX.test(trimmed)) {
      activeSection = "";
      continue;
    }

    const headerMatch = trimmed.match(SECTION_HEADER_REGEX);
    if (headerMatch) {
      const headerName = headerMatch[1].toLowerCase();
      const inlineContent = headerMatch[2]?.trim() ?? "";

      if (
        headerName.includes("skill") ||
        headerName.includes("technolog") ||
        headerName.includes("tool") ||
        headerName.includes("language")
      ) {
        activeSection = "skills";
        if (inlineContent) {
          skillCandidates.push(...splitSkillTokens(inlineContent));
        }
      } else if (
        headerName.includes("project") ||
        headerName.includes("research") ||
        headerName.includes("experience")
      ) {
        if (headerName === "research interests") {
          activeSection = "subjects";
          if (inlineContent) {
            subjectCandidates.push(...splitSkillTokens(inlineContent));
          }
        } else {
          activeSection = "projects";
          if (inlineContent) {
            projectSectionLines.push(inlineContent);
          }
        }
      } else if (
        headerName.includes("subject") ||
        headerName.includes("interest") ||
        headerName.includes("coursework")
      ) {
        activeSection = "subjects";
        if (inlineContent) {
          subjectCandidates.push(...splitSkillTokens(inlineContent));
        }
      } else {
        activeSection = headerName;
      }
      continue;
    }

    if (activeSection === "skills") {
      skillCandidates.push(...splitSkillTokens(trimmed));
    } else if (activeSection === "subjects") {
      subjectCandidates.push(...splitSkillTokens(trimmed));
    } else if (activeSection === "projects") {
      projectSectionLines.push(rawLine);
    }
  }

  for (const pattern of KNOWN_SKILL_PATTERNS) {
    if (pattern.regex.test(source)) {
      skillCandidates.push(pattern.label);
    }
  }

  for (const pattern of KNOWN_SUBJECT_PATTERNS) {
    if (pattern.regex.test(source)) {
      subjectCandidates.push(pattern.label);
    }
  }

  const artifactData = parseArtifactProjects(source);
  const sectionProjects = parseProjectLines(projectSectionLines);

  const projectMap = new Map<string, ExtractedProject>();
  for (const project of [...artifactData.projects, ...sectionProjects]) {
    const key = project.title.toLowerCase();
    if (!projectMap.has(key)) {
      projectMap.set(key, project);
    }
  }
  const projects = Array.from(projectMap.values()).slice(0, 12);

  const linkMap = new Map<string, ExtractedLink>();
  for (const link of [...artifactData.links, ...extractUrls(source)]) {
    if (!linkMap.has(link.url)) {
      linkMap.set(link.url, link);
    }
  }
  const links = Array.from(linkMap.values()).slice(0, 12);

  const researchMentorTopic = extractResearchTopic(lines, projects);

  return {
    name,
    school,
    grade,
    email,
    rawSkills: dedupeStrings(skillCandidates, 30),
    subjects: dedupeStrings(subjectCandidates, 15),
    projects,
    links,
    researchMentorTopic,
  };
}

/**
 * Nano-Agent 1: Extracts strictly grounded student profile facts from raw resume,
 * project notes, and uploaded artifact text. Never invents missing schools or grades.
 */
export async function extractFacts(
  input: FactExtractorInput
): Promise<FactExtractorResult> {
  const source = input.rawSourceText.trim();
  if (!source) {
    return {
      facts: extractFactsHeuristic(input),
      mode: "heuristic-fallback",
      warnings: ["No source text provided; initialized facts from account name."],
    };
  }

  const systemPrompt = [
    "You are Nano-Agent 1 (Fact Extractor) for the Buildemics Student Public Directory.",
    "Extract ONLY strictly grounded facts explicitly present in the provided student source text.",
    "RULES:",
    "1. Never invent or guess a school, grade, email, URL, award, or metric.",
    "2. If school is not explicitly stated, set school to null.",
    "3. If grade (e.g. Grade 9, Grade 10, Grade 11, Grade 12) is not explicitly stated, set grade to null.",
    "4. Extract rawSkills, academic subjects, projects (title, grounded notes, role, subject, url, tags, isBuildemicsResearch), links, and researchMentorTopic (null if none).",
    "5. Return valid JSON matching the exact schema keys: name, school, grade, email, rawSkills, subjects, projects, links, researchMentorTopic.",
  ].join("\n");

  const userPrompt = [
    `Fallback student name (use only if no name appears in the text): ${input.fallbackName}`,
    "",
    "Student source text:",
    source.slice(0, 24_000),
  ].join("\n");

  const result = await callStructuredJsonLLM({
    systemPrompt,
    userPrompt,
    schema: ExtractedFactsSchema,
    fallback: () => extractFactsHeuristic(input),
  });

  const warnings = result.warning ? [result.warning] : [];

  return {
    facts: {
      ...result.data,
      name: result.data.name.trim() || input.fallbackName || "Buildemics Student",
      school: result.data.school?.trim() || null,
      grade: result.data.grade?.trim() || null,
      email: result.data.email?.trim() || null,
      researchMentorTopic: result.data.researchMentorTopic?.trim() || null,
    },
    mode: result.mode,
    warnings,
  };
}
