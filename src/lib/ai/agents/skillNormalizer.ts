import { z } from "zod";
import { type ExtractedFacts } from "@/lib/ai/agents/factExtractor";
import {
  callStructuredJsonLLM,
  hasConfiguredLlmProvider,
  type PipelineExecutionMode,
} from "@/lib/ai/llmClient";

const NormalizedTaxonomiesSchema = z.object({
  skills: z.array(z.string().min(1).max(50)).max(20),
  subjects: z.array(z.string().min(1).max(50)).max(10),
});

export interface SkillNormalizerResult {
  skills: string[];
  subjects: string[];
  mode: PipelineExecutionMode;
  warnings: string[];
}

const CANONICAL_SKILL_MAP: Record<string, string> = {
  py: "Python",
  python: "Python",
  python3: "Python",
  "python 3": "Python",
  js: "JavaScript",
  javascript: "JavaScript",
  es6: "JavaScript",
  ts: "TypeScript",
  typescript: "TypeScript",
  react: "React",
  reactjs: "React",
  "react.js": "React",
  next: "Next.js",
  nextjs: "Next.js",
  "next.js": "Next.js",
  node: "Node.js",
  nodejs: "Node.js",
  "node.js": "Node.js",
  html: "HTML",
  html5: "HTML",
  css: "CSS",
  css3: "CSS",
  tailwind: "Tailwind CSS",
  tailwindcss: "Tailwind CSS",
  "tailwind css": "Tailwind CSS",
  ml: "Machine Learning",
  "machine learning": "Machine Learning",
  dl: "Deep Learning",
  "deep learning": "Deep Learning",
  ai: "Artificial Intelligence",
  "artificial intelligence": "Artificial Intelligence",
  nlp: "NLP",
  "natural language processing": "NLP",
  cv: "Computer Vision",
  "computer vision": "Computer Vision",
  llm: "LLMs",
  llms: "LLMs",
  "large language models": "LLMs",
  pytorch: "PyTorch",
  torch: "PyTorch",
  tf: "TensorFlow",
  tensorflow: "TensorFlow",
  sklearn: "scikit-learn",
  "scikit learn": "scikit-learn",
  "scikit-learn": "scikit-learn",
  pandas: "Pandas",
  numpy: "NumPy",
  scipy: "SciPy",
  matplotlib: "Data Visualization",
  "data viz": "Data Visualization",
  "data visualization": "Data Visualization",
  "data analysis": "Data Analysis",
  "data analytics": "Data Analysis",
  "climate modeling": "Climate Modeling",
  "climate modelling": "Climate Modeling",
  "statistical modeling": "Statistical Modeling",
  statistics: "Statistical Modeling",
  stats: "Statistical Modeling",
  bioinformatics: "Bioinformatics",
  crispr: "CRISPR",
  pcr: "PCR",
  "wet lab": "Wet Lab",
  r: "R",
  rstudio: "R",
  "r language": "R",
  sql: "SQL",
  postgres: "PostgreSQL",
  postgresql: "PostgreSQL",
  prisma: "Prisma",
  git: "Git",
  github: "Git",
  docker: "Docker",
  aws: "AWS",
  gcp: "Google Cloud",
  "google cloud": "Google Cloud",
  arduino: "Arduino",
  "raspberry pi": "Raspberry Pi",
  rpi: "Raspberry Pi",
  esp32: "ESP32",
  ros: "ROS",
  ros2: "ROS",
  cad: "CAD",
  solidworks: "CAD",
  "fusion 360": "CAD",
  fusion360: "CAD",
  onshape: "CAD",
  pcb: "PCB Design",
  kicad: "PCB Design",
  "pcb design": "PCB Design",
  gis: "GIS",
  qgis: "GIS",
  arcgis: "GIS",
  latex: "LaTeX",
  matlab: "MATLAB",
  "c++": "C++",
  cpp: "C++",
  "c#": "C#",
  csharp: "C#",
  java: "Java",
  rust: "Rust",
  go: "Go",
  golang: "Go",
  figma: "Figma",
  "ui/ux": "UI/UX Design",
  ux: "UI/UX Design",
  "ui/ux design": "UI/UX Design",
};

const CANONICAL_SUBJECT_MAP: Record<string, string> = {
  climate: "Climate Science",
  "climate science": "Climate Science",
  "climate change": "Climate Science",
  "climate modeling": "Climate Science",
  "climate modelling": "Climate Science",
  "atmospheric science": "Climate Science",
  environment: "Environmental Science",
  "environmental science": "Environmental Science",
  ecology: "Environmental Science",
  sustainability: "Environmental Science",
  cs: "Computer Science",
  "computer science": "Computer Science",
  "software engineering": "Computer Science",
  ai: "Artificial Intelligence",
  ml: "Artificial Intelligence",
  "machine learning": "Artificial Intelligence",
  "deep learning": "Artificial Intelligence",
  "artificial intelligence": "Artificial Intelligence",
  "data science": "Data Science",
  "data analysis": "Data Science",
  bioinformatics: "Computational Biology",
  "computational biology": "Computational Biology",
  "comp bio": "Computational Biology",
  genomics: "Computational Biology",
  biology: "Molecular Biology",
  "molecular biology": "Molecular Biology",
  genetics: "Molecular Biology",
  crispr: "Molecular Biology",
  neuroscience: "Neuroscience",
  neurobiology: "Neuroscience",
  biomedical: "Biomedical Science",
  "biomedical engineering": "Biomedical Science",
  "biomedical science": "Biomedical Science",
  "public health": "Biomedical Science",
  epidemiology: "Biomedical Science",
  medicine: "Biomedical Science",
  robotics: "Robotics",
  mechatronics: "Robotics",
  "embedded systems": "Robotics",
  hardware: "Robotics",
  physics: "Physics",
  quantum: "Physics",
  "quantum computing": "Physics",
  optics: "Physics",
  photonics: "Physics",
  astronomy: "Astrophysics",
  astrophysics: "Astrophysics",
  chemistry: "Chemistry",
  biochemistry: "Biochemistry",
  "materials science": "Materials Science",
  math: "Mathematics",
  mathematics: "Mathematics",
  "applied math": "Mathematics",
  economics: "Economics",
  econometrics: "Economics",
  finance: "Economics",
  "civic tech": "Civic Tech & Policy",
  "public policy": "Civic Tech & Policy",
  "urban planning": "Civic Tech & Policy",
  "civic tech & policy": "Civic Tech & Policy",
  education: "Education Technology",
  edtech: "Education Technology",
};

const SKILL_TO_SUBJECT_HINTS: Record<string, string> = {
  "Climate Modeling": "Climate Science",
  GIS: "Environmental Science",
  PyTorch: "Artificial Intelligence",
  TensorFlow: "Artificial Intelligence",
  "Machine Learning": "Artificial Intelligence",
  "Deep Learning": "Artificial Intelligence",
  NLP: "Artificial Intelligence",
  "Computer Vision": "Artificial Intelligence",
  LLMs: "Artificial Intelligence",
  Bioinformatics: "Computational Biology",
  CRISPR: "Molecular Biology",
  PCR: "Molecular Biology",
  Arduino: "Robotics",
  "Raspberry Pi": "Robotics",
  ESP32: "Robotics",
  ROS: "Robotics",
  CAD: "Robotics",
  "PCB Design": "Robotics",
  "Data Analysis": "Data Science",
  "Statistical Modeling": "Data Science",
};

function toCleanTitleCase(value: string): string {
  return value
    .trim()
    .replace(/\s+/g, " ")
    .split(" ")
    .map((word) => {
      if (word.length <= 3 && word === word.toUpperCase()) {
        return word;
      }
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

function dedupeCapped(items: string[], maxCount: number, maxLen: number): string[] {
  const seen = new Set<string>();
  const result: string[] = [];

  for (const item of items) {
    const trimmed = item.trim().slice(0, maxLen).trim();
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

/**
 * Normalizes a single messy skill token using the canonical skill table.
 */
export function normalizeSkillToken(rawSkill: string): string {
  const cleaned = rawSkill.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";

  const mapped = CANONICAL_SKILL_MAP[cleaned.toLowerCase()];
  if (mapped) return mapped;

  return toCleanTitleCase(cleaned).slice(0, 50);
}

/**
 * Normalizes a single subject or topic token using the canonical subject table.
 */
export function normalizeSubjectToken(rawSubject: string): string {
  const cleaned = rawSubject.trim().replace(/\s+/g, " ");
  if (!cleaned) return "";

  const mapped = CANONICAL_SUBJECT_MAP[cleaned.toLowerCase()];
  if (mapped) return mapped;

  return toCleanTitleCase(cleaned).slice(0, 50);
}

/**
 * Deterministic canonical mapping fallback for skills and research subjects.
 */
export function normalizeSkillsAndSubjectsHeuristic(facts: ExtractedFacts): {
  skills: string[];
  subjects: string[];
} {
  const mappedSkills = facts.rawSkills
    .map(normalizeSkillToken)
    .filter(Boolean);
  const skills = dedupeCapped(mappedSkills, 20, 50);

  const rawSubjectCandidates = [...facts.subjects];
  if (facts.researchMentorTopic) {
    for (const [alias, canonical] of Object.entries(CANONICAL_SUBJECT_MAP)) {
      if (facts.researchMentorTopic.toLowerCase().includes(alias)) {
        rawSubjectCandidates.push(canonical);
      }
    }
  }

  for (const skill of skills) {
    const hinted = SKILL_TO_SUBJECT_HINTS[skill];
    if (hinted) {
      rawSubjectCandidates.push(hinted);
    }
  }

  const mappedSubjects = rawSubjectCandidates
    .map(normalizeSubjectToken)
    .filter(Boolean);
  const subjects = dedupeCapped(mappedSubjects, 10, 50);

  return { skills, subjects };
}

/**
 * Nano-Agent 2: Normalizes messy skills and research subjects into clean canonical
 * taxonomies using a deterministic canonical table plus LLM refinement when available.
 */
export async function normalizeSkillsAndSubjects(
  facts: ExtractedFacts
): Promise<SkillNormalizerResult> {
  const baseline = normalizeSkillsAndSubjectsHeuristic(facts);

  if (
    !hasConfiguredLlmProvider() ||
    (facts.rawSkills.length === 0 &&
      facts.subjects.length === 0 &&
      facts.projects.length === 0)
  ) {
    return {
      skills: baseline.skills,
      subjects: baseline.subjects,
      mode: "heuristic-fallback",
      warnings: [],
    };
  }

  const systemPrompt = [
    "You are Nano-Agent 2 (Skill & Subject Normalizer) for the Buildemics Student Public Directory.",
    "Normalize messy skill strings (e.g. 'py' -> 'Python', 'js' -> 'JavaScript', 'ml' -> 'Machine Learning', 'react.js' -> 'React', 'climate modeling' -> 'Climate Modeling') into clean canonical labels.",
    "Also produce concise canonical academic research subjects (max 10) grounded strictly in the provided facts.",
    "Do NOT invent skills or subjects unrelated to the extracted facts.",
    "Return JSON: { \"skills\": string[], \"subjects\": string[] }.",
  ].join("\n");

  const userPrompt = JSON.stringify({
    rawSkills: facts.rawSkills,
    rawSubjects: facts.subjects,
    researchMentorTopic: facts.researchMentorTopic ?? null,
    projects: facts.projects.map((p) => ({
      title: p.title,
      notes: p.notes.slice(0, 300),
    })),
    canonicalBaseline: baseline,
  });

  const result = await callStructuredJsonLLM({
    systemPrompt,
    userPrompt,
    schema: NormalizedTaxonomiesSchema,
    fallback: () => baseline,
  });

  return {
    skills: dedupeCapped(result.data.skills.map(normalizeSkillToken), 20, 50),
    subjects: dedupeCapped(
      result.data.subjects.map(normalizeSubjectToken),
      10,
      50
    ),
    mode: result.mode,
    warnings: result.warning ? [result.warning] : [],
  };
}
