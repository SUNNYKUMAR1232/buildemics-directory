import { z } from "zod";
import { type ExtractedFacts, type ExtractedProject } from "@/lib/ai/agents/factExtractor";
import {
  callStructuredJsonLLM,
  hasConfiguredLlmProvider,
  type PipelineExecutionMode,
} from "@/lib/ai/llmClient";

export const CopywriterProjectSchema = z.object({
  title: z.string().min(1).max(160),
  summary: z.string().min(1).max(800),
  role: z.string().max(120).nullable().optional(),
  subject: z.string().max(80).nullable().optional(),
  url: z.string().max(500).nullable().optional(),
  tags: z.array(z.string().max(40)).max(8).default([]),
  isBuildemicsResearch: z.boolean().default(false),
});

export const CopywriterOutputSchema = z.object({
  headline: z.string().min(1).max(220),
  bio: z.string().max(1200).default(""),
  projects: z.array(CopywriterProjectSchema).max(12).default([]),
});

export type CopywriterProject = z.infer<typeof CopywriterProjectSchema>;
export type CopywriterOutput = z.infer<typeof CopywriterOutputSchema>;

export interface CardCopywriterInput {
  facts: ExtractedFacts;
  skills: string[];
  subjects: string[];
}

export interface CardCopywriterResult {
  copy: CopywriterOutput;
  mode: PipelineExecutionMode;
  warnings: string[];
}

function formatList(items: string[]): string {
  if (items.length === 0) return "";
  if (items.length === 1) return items[0];
  if (items.length === 2) return `${items[0]} and ${items[1]}`;
  return `${items.slice(0, -1).join(", ")}, and ${items[items.length - 1]}`;
}

function polishProjectSummary(project: ExtractedProject): string {
  const cleaned = project.notes
    .replace(/^[-*•◦▪‣]\s+/gm, "")
    .replace(/\s+/g, " ")
    .trim();

  if (!cleaned) {
    return `${project.title}.`.slice(0, 800);
  }

  const sentences = cleaned
    .split(/(?<=[.!?])\s+/)
    .map((sentence) => sentence.trim())
    .filter(Boolean);

  const selected = sentences.slice(0, 2).join(" ").trim() || cleaned;
  const bounded =
    selected.length > 780 ? `${selected.slice(0, 777).trimEnd()}...` : selected;

  return /[.!?]$/.test(bounded) ? bounded : `${bounded}.`;
}

function inferProjectTags(
  project: ExtractedProject,
  skills: string[]
): string[] {
  if (project.tags.length > 0) {
    return project.tags.slice(0, 8).map((tag) => tag.slice(0, 40));
  }

  const haystack = `${project.title} ${project.notes}`.toLowerCase();
  const matched = skills.filter((skill) =>
    haystack.includes(skill.toLowerCase())
  );

  return matched.slice(0, 8).map((tag) => tag.slice(0, 40));
}

function inferProjectSubject(
  project: ExtractedProject,
  subjects: string[]
): string | null {
  if (project.subject?.trim()) {
    return project.subject.trim().slice(0, 80);
  }

  const haystack = `${project.title} ${project.notes}`.toLowerCase();
  const matched = subjects.find((subject) =>
    haystack.includes(subject.toLowerCase())
  );

  return (matched ?? subjects[0] ?? null)?.slice(0, 80) ?? null;
}

/**
 * Deterministic fallback copywriter grounded strictly in extracted facts.
 */
export function writeProfileCardCopyHeuristic(
  input: CardCopywriterInput
): CopywriterOutput {
  const { facts, skills, subjects } = input;
  const firstName = facts.name.split(/\s+/)[0] || facts.name;
  const gradePrefix = facts.grade ? `${facts.grade} ` : "";

  let headline: string;
  if (subjects.length > 0) {
    const focus = subjects.slice(0, 2).join(" & ");
    if (facts.researchMentorTopic) {
      headline = `${gradePrefix}${focus} Researcher — ${facts.researchMentorTopic}`;
    } else if (skills.length > 0) {
      headline = `${gradePrefix}${focus} Researcher building with ${skills
        .slice(0, 3)
        .join(", ")}`;
    } else {
      headline = `${gradePrefix}${focus} Student Researcher`;
    }
  } else if (skills.length > 0) {
    headline = `${gradePrefix}Student Builder & Researcher (${skills
      .slice(0, 3)
      .join(", ")})`;
  } else if (facts.projects.length > 0) {
    headline = `${gradePrefix}Student Researcher — ${facts.projects[0].title}`;
  } else {
    headline = `${gradePrefix}Buildemics Student Researcher`;
  }

  const sentences: string[] = [];

  const identityParts: string[] = [facts.name];
  if (facts.grade && facts.school) {
    identityParts.push(`is a ${facts.grade} student at ${facts.school}`);
  } else if (facts.grade) {
    identityParts.push(`is a ${facts.grade} student`);
  } else if (facts.school) {
    identityParts.push(`is a student at ${facts.school}`);
  } else {
    identityParts.push("is a student researcher");
  }

  if (subjects.length > 0) {
    identityParts.push(
      `focusing on ${formatList(subjects.slice(0, 3))}`
    );
  }
  sentences.push(`${identityParts.join(" ")}.`);

  if (facts.researchMentorTopic) {
    sentences.push(
      `Through Buildemics mentored research, ${firstName} is exploring ${facts.researchMentorTopic}.`
    );
  } else if (facts.projects.length > 0) {
    const titles = facts.projects.slice(0, 2).map((project) => project.title);
    sentences.push(`Recent work includes ${formatList(titles)}.`);
  }

  if (skills.length > 0) {
    sentences.push(
      `Technical skills include ${formatList(skills.slice(0, 6))}.`
    );
  }

  const projects: CopywriterProject[] = facts.projects
    .slice(0, 12)
    .map((project) => ({
      title: project.title.slice(0, 160),
      summary: polishProjectSummary(project),
      role: project.role?.trim().slice(0, 120) || null,
      subject: inferProjectSubject(project, subjects),
      url: project.url?.trim() || null,
      tags: inferProjectTags(project, skills),
      isBuildemicsResearch: project.isBuildemicsResearch,
    }));

  return {
    headline: headline.replace(/\s+/g, " ").trim().slice(0, 220),
    bio: sentences.join(" ").trim().slice(0, 1200),
    projects,
  };
}

/**
 * Nano-Agent 3: Generates a crisp 1-line headline, concise 2-3 sentence bio,
 * and polished 1-2 sentence project summaries grounded strictly in extracted facts.
 */
export async function writeProfileCardCopy(
  input: CardCopywriterInput
): Promise<CardCopywriterResult> {
  const baseline = writeProfileCardCopyHeuristic(input);

  if (!hasConfiguredLlmProvider()) {
    return {
      copy: baseline,
      mode: "heuristic-fallback",
      warnings: [],
    };
  }

  const hasContent =
    input.facts.projects.length > 0 ||
    input.skills.length > 0 ||
    input.subjects.length > 0 ||
    Boolean(input.facts.researchMentorTopic);

  if (!hasContent) {
    return {
      copy: baseline,
      mode: "heuristic-fallback",
      warnings: [],
    };
  }

  const systemPrompt = [
    "You are Nano-Agent 3 (Card Copywriter) for the Buildemics Student Public Directory.",
    "Write crisp, scannable, academic-showcase copy grounded STRICTLY in the provided JSON facts.",
    "RULES:",
    "1. headline: One crisp line (max 220 chars) highlighting grade/focus/skills without hype.",
    "2. bio: 2-3 concise sentences (max 1200 chars) summarizing focus, mentored research, projects, and skills.",
    "3. projects: Rewrite each project into a polished 1-2 sentence summary grounded strictly in its notes. Keep exact title, url, and isBuildemicsResearch flag.",
    "4. NEVER invent schools, grades, awards, metrics, GPAs, or dates not present in the facts.",
    "5. NEVER include phone numbers, street addresses, or email addresses in headline, bio, or project summaries.",
    "6. Return valid JSON matching: { headline, bio, projects }.",
  ].join("\n");

  const userPrompt = JSON.stringify({
    name: input.facts.name,
    school: input.facts.school ?? null,
    grade: input.facts.grade ?? null,
    researchMentorTopic: input.facts.researchMentorTopic ?? null,
    skills: input.skills,
    subjects: input.subjects,
    projects: input.facts.projects,
  });

  const result = await callStructuredJsonLLM({
    systemPrompt,
    userPrompt,
    schema: CopywriterOutputSchema,
    fallback: () => baseline,
  });

  return {
    copy: result.data,
    mode: result.mode,
    warnings: result.warning ? [result.warning] : [],
  };
}
