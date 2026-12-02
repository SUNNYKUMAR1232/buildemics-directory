import { writeProfileCardCopy } from "@/lib/ai/agents/cardCopywriter";
import { extractFacts } from "@/lib/ai/agents/factExtractor";
import { enforceGroundingGuard } from "@/lib/ai/agents/groundingGuard";
import { normalizeSkillsAndSubjects } from "@/lib/ai/agents/skillNormalizer";
import { type PipelineExecutionMode } from "@/lib/ai/llmClient";
import { type GeneratedProfileDraft } from "@/types/profile";

export interface ProfileNanoPipelineInput {
  fallbackName: string;
  rawSourceText: string;
}

export interface PipelineTraceStep {
  stage: string;
  summary: string;
  durationMs: number;
}

export interface ProfileNanoPipelineResult {
  draft: GeneratedProfileDraft;
  trace: PipelineTraceStep[];
  mode: PipelineExecutionMode;
  warnings: string[];
}

/**
 * Orchestrates the 4-stage Runtime Multi-Nano-Agent Pipeline:
 * 1. Fact Extractor (grounded facts from resume, notes, and URLs)
 * 2. Skill Normalizer (canonical skill & subject taxonomy mapping)
 * 3. Card Copywriter (1-line headline, concise bio, polished project summaries)
 * 4. Grounding & PII Guard (schema validation, URL filtering, PII redaction)
 */
export async function runProfileNanoPipeline(
  input: ProfileNanoPipelineInput
): Promise<ProfileNanoPipelineResult> {
  const trace: PipelineTraceStep[] = [];
  const warnings: string[] = [];
  let usedLlm = false;

  // Stage 1: Fact Extractor
  const stage1Start = Date.now();
  const stage1 = await extractFacts({
    fallbackName: input.fallbackName,
    rawSourceText: input.rawSourceText,
  });
  if (stage1.mode === "llm") usedLlm = true;
  warnings.push(...stage1.warnings);
  trace.push({
    stage: "Fact Extractor",
    summary: `Extracted ${stage1.facts.rawSkills.length} raw skills, ${stage1.facts.projects.length} projects, and ${stage1.facts.links.length} links (${stage1.mode}).`,
    durationMs: Date.now() - stage1Start,
  });

  // Stage 2: Skill & Subject Normalizer
  const stage2Start = Date.now();
  const stage2 = await normalizeSkillsAndSubjects(stage1.facts);
  if (stage2.mode === "llm") usedLlm = true;
  warnings.push(...stage2.warnings);
  trace.push({
    stage: "Skill Normalizer",
    summary: `Normalized into ${stage2.skills.length} canonical skills and ${stage2.subjects.length} research subjects (${stage2.mode}).`,
    durationMs: Date.now() - stage2Start,
  });

  // Stage 3: Card Copywriter
  const stage3Start = Date.now();
  const stage3 = await writeProfileCardCopy({
    facts: stage1.facts,
    skills: stage2.skills,
    subjects: stage2.subjects,
  });
  if (stage3.mode === "llm") usedLlm = true;
  warnings.push(...stage3.warnings);
  trace.push({
    stage: "Card Copywriter",
    summary: `Generated headline, bio (${stage3.copy.bio.length} chars), and ${stage3.copy.projects.length} project summaries (${stage3.mode}).`,
    durationMs: Date.now() - stage3Start,
  });

  // Stage 4: Grounding & PII Guard
  const stage4Start = Date.now();
  const stage4 = enforceGroundingGuard({
    candidateDraft: {
      name: stage1.facts.name,
      school: stage1.facts.school,
      grade: stage1.facts.grade,
      headline: stage3.copy.headline,
      bio: stage3.copy.bio,
      skills: stage2.skills,
      subjects: stage2.subjects,
      projects: stage3.copy.projects,
      links: stage1.facts.links,
      researchMentorTopic: stage1.facts.researchMentorTopic,
    },
    rawSourceText: input.rawSourceText,
    fallbackName: input.fallbackName,
  });
  warnings.push(...stage4.warnings, ...stage4.redactions);
  trace.push({
    stage: "Grounding Guard",
    summary: `Validated schema with ${stage4.redactions.length} PII redactions and ${stage4.warnings.length} grounding notices.`,
    durationMs: Date.now() - stage4Start,
  });

  return {
    draft: stage4.draft,
    trace,
    mode: usedLlm ? "llm" : "heuristic-fallback",
    warnings: Array.from(new Set(warnings)),
  };
}
