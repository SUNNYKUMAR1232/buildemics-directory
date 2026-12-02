import { prisma } from "@/lib/db";
import {
  PublicStudentProfile,
  RawProfileRecord,
  sanitizePublicProfile,
} from "@/types/profile";

const EMBEDDING_DIMENSION = 64;
const OPENAI_TIMEOUT_MS = 2500;
const MIN_SEMANTIC_THRESHOLD = 0.12;

export interface DirectoryQueryParams {
  q?: string;
  skill?: string;
  subject?: string;
  grade?: string;
  featuredOnly?: boolean;
}

export interface DirectoryFacets {
  skills: string[];
  subjects: string[];
  grades: string[];
}

export interface DirectoryQueryResult {
  profiles: PublicStudentProfile[];
  facets: DirectoryFacets;
}

const STOP_WORDS = new Set([
  "a",
  "an",
  "and",
  "are",
  "as",
  "at",
  "be",
  "by",
  "did",
  "do",
  "does",
  "for",
  "from",
  "had",
  "has",
  "have",
  "in",
  "into",
  "is",
  "it",
  "its",
  "of",
  "on",
  "or",
  "our",
  "student",
  "students",
  "that",
  "the",
  "their",
  "this",
  "to",
  "using",
  "was",
  "were",
  "who",
  "with",
  "worked",
]);

/**
 * Semantic concept clusters so natural-language queries match related terms
 * deterministically even when OPENAI_API_KEY is not configured.
 */
const SEMANTIC_CLUSTERS: ReadonlyArray<{ cluster: string; terms: readonly string[] }> = [
  {
    cluster: "concept_climate",
    terms: [
      "climate",
      "environment",
      "environmental",
      "carbon",
      "weather",
      "emission",
      "sustainability",
      "sustainable",
      "renewable",
      "solar",
      "wind",
      "ecology",
      "ecological",
      "ocean",
      "warming",
      "greenhouse",
      "wildfire",
      "air",
      "water",
      "soil",
      "energy",
      "flood",
      "deforestation",
      "biodiversity",
      "atmos",
      "meteorology",
    ],
  },
  {
    cluster: "concept_ai_ml",
    terms: [
      "ai",
      "ml",
      "machine",
      "learning",
      "neural",
      "deep",
      "transformer",
      "llm",
      "nlp",
      "vision",
      "pytorch",
      "tensorflow",
      "scikit",
      "sklearn",
      "classification",
      "regression",
      "model",
      "clustering",
      "reinforcement",
      "predictive",
      "algorithm",
      "data",
      "analytics",
      "artificial",
      "intelligence",
    ],
  },
  {
    cluster: "concept_bio",
    terms: [
      "bio",
      "biology",
      "biological",
      "bioinformatic",
      "bioinformatics",
      "crispr",
      "gene",
      "genetic",
      "genomic",
      "genomics",
      "dna",
      "rna",
      "protein",
      "cell",
      "cellular",
      "microbiome",
      "medical",
      "medicine",
      "health",
      "clinical",
      "pathology",
      "neuroscience",
      "biotech",
      "biochemistry",
      "molecular",
      "epidemiology",
    ],
  },
  {
    cluster: "concept_robotics",
    terms: [
      "robot",
      "robotics",
      "hardware",
      "arduino",
      "raspberry",
      "esp32",
      "iot",
      "sensor",
      "drone",
      "pcb",
      "circuit",
      "embedded",
      "firmware",
      "actuator",
      "cad",
      "mechanical",
      "mechatronic",
      "lidar",
      "microcontroller",
      "telemetry",
    ],
  },
  {
    cluster: "concept_software",
    terms: [
      "web",
      "react",
      "nextjs",
      "typescript",
      "javascript",
      "python",
      "rust",
      "java",
      "cpp",
      "api",
      "backend",
      "frontend",
      "fullstack",
      "database",
      "sql",
      "cloud",
      "distributed",
      "security",
      "cybersecurity",
      "crypto",
      "app",
      "mobile",
      "software",
    ],
  },
  {
    cluster: "concept_physics_math",
    terms: [
      "physic",
      "physics",
      "quantum",
      "math",
      "mathematic",
      "mathematics",
      "calculus",
      "statistic",
      "statistics",
      "astrophysic",
      "astronomy",
      "orbital",
      "satellite",
      "simulation",
      "optic",
      "photonic",
      "mechanic",
      "thermodynamic",
    ],
  },
  {
    cluster: "concept_social_policy",
    terms: [
      "economic",
      "economics",
      "finance",
      "policy",
      "sociology",
      "psychology",
      "education",
      "civic",
      "urban",
      "housing",
      "equity",
      "accessibility",
      "linguistic",
      "ethics",
    ],
  },
];

const TERM_TO_CLUSTERS = buildTermToClusterMap();

function buildTermToClusterMap(): Map<string, string[]> {
  const map = new Map<string, string[]>();
  for (const entry of SEMANTIC_CLUSTERS) {
    for (const term of entry.terms) {
      const stemmed = stemToken(term);
      for (const variant of [term, stemmed]) {
        const existing = map.get(variant) ?? [];
        if (!existing.includes(entry.cluster)) {
          existing.push(entry.cluster);
          map.set(variant, existing);
        }
      }
    }
  }
  return map;
}

/**
 * Lightweight deterministic stemmer for English academic/technical terms.
 */
function stemToken(token: string): string {
  if (token.length <= 4) {
    return token;
  }
  if (token.endsWith("ies") && token.length > 5) {
    return `${token.slice(0, -3)}y`;
  }
  if (token.endsWith("ing") && token.length > 6) {
    return token.slice(0, -3);
  }
  if (token.endsWith("tion") && token.length > 6) {
    return token.slice(0, -4);
  }
  if (token.endsWith("ment") && token.length > 6) {
    return token.slice(0, -4);
  }
  if (token.endsWith("es") && token.length > 5) {
    return token.slice(0, -2);
  }
  if (token.endsWith("s") && !token.endsWith("ss") && token.length > 4) {
    return token.slice(0, -1);
  }
  return token;
}

function fnv1aHash(input: string, seed = 2166136261): number {
  let hash = seed >>> 0;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function tokenizeAndExpand(text: string): {
  stemmed: string[];
  clusters: string[];
} {
  const rawTokens = text
    .toLowerCase()
    .replace(/[^a-z0-9\s]+/g, " ")
    .split(/\s+/)
    .filter((token) => token.length > 1 && !STOP_WORDS.has(token));

  const stemmed: string[] = [];
  const clusterSet = new Set<string>();

  for (const token of rawTokens) {
    const root = stemToken(token);
    stemmed.push(root);

    const directClusters = TERM_TO_CLUSTERS.get(token);
    const rootClusters = TERM_TO_CLUSTERS.get(root);
    for (const cluster of [...(directClusters ?? []), ...(rootClusters ?? [])]) {
      clusterSet.add(cluster);
    }
  }

  return { stemmed, clusters: Array.from(clusterSet) };
}

function addWeightedFeature(
  vector: number[],
  feature: string,
  weight: number
): void {
  const bucketHash = fnv1aHash(feature, 2166136261);
  const signHash = fnv1aHash(feature, 3735928559);
  const index = bucketHash % EMBEDDING_DIMENSION;
  const sign = (signHash & 1) === 0 ? 1 : -1;
  vector[index] += sign * weight;
}

function normalizeVector(vector: number[]): number[] {
  let sumSquares = 0;
  for (const value of vector) {
    sumSquares += value * value;
  }
  if (sumSquares === 0) {
    return vector;
  }
  const norm = Math.sqrt(sumSquares);
  return vector.map((value) => Number((value / norm).toFixed(6)));
}

/**
 * Computes a deterministic 64-dimensional normalized semantic feature-hash vector
 * with stem and academic-domain synonym expansion.
 */
export function computeDeterministicEmbedding(text: string): number[] {
  const vector = new Array<number>(EMBEDDING_DIMENSION).fill(0);
  const { stemmed, clusters } = tokenizeAndExpand(text);

  if (stemmed.length === 0 && clusters.length === 0) {
    return vector;
  }

  for (let i = 0; i < stemmed.length; i += 1) {
    const token = stemmed[i];
    addWeightedFeature(vector, `tok:${token}`, 1.5);
    if (i < stemmed.length - 1) {
      addWeightedFeature(vector, `bi:${token}_${stemmed[i + 1]}`, 1.0);
    }
  }

  for (const cluster of clusters) {
    addWeightedFeature(vector, `clu:${cluster}`, 2.4);
  }

  return normalizeVector(vector);
}

/**
 * Computes a text embedding vector. Uses OpenAI embeddings when OPENAI_API_KEY
 * is configured (with fast timeout fallback), otherwise computes a deterministic
 * 64-dimensional normalized semantic feature-hash vector.
 */
export async function computeTextEmbedding(text: string): Promise<number[]> {
  const trimmed = text.trim();
  if (!trimmed) {
    return new Array<number>(EMBEDDING_DIMENSION).fill(0);
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return computeDeterministicEmbedding(trimmed);
  }

  try {
    const response = await fetch("https://api.openai.com/v1/embeddings", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      body: JSON.stringify({
        model: "text-embedding-3-small",
        input: trimmed.slice(0, 8000),
      }),
      signal: AbortSignal.timeout(OPENAI_TIMEOUT_MS),
    });

    if (!response.ok) {
      return computeDeterministicEmbedding(trimmed);
    }

    const payload = (await response.json()) as {
      data?: Array<{ embedding?: unknown }>;
    };
    const embedding = payload.data?.[0]?.embedding;
    if (
      Array.isArray(embedding) &&
      embedding.length > 0 &&
      embedding.every((item) => typeof item === "number")
    ) {
      return embedding;
    }
  } catch {
    // Fast fallback to deterministic semantic hashing on network/timeout errors.
  }

  return computeDeterministicEmbedding(trimmed);
}

/**
 * Computes cosine similarity between two numeric vectors.
 * Returns 0 for empty, zero-norm, or dimension-mismatched vectors.
 */
export function cosineSimilarity(a: number[], b: number[]): number {
  if (a.length === 0 || b.length === 0 || a.length !== b.length) {
    return 0;
  }

  let dot = 0;
  let normA = 0;
  let normB = 0;

  for (let i = 0; i < a.length; i += 1) {
    const va = a[i];
    const vb = b[i];
    dot += va * vb;
    normA += va * va;
    normB += vb * vb;
  }

  if (normA === 0 || normB === 0) {
    return 0;
  }

  return dot / (Math.sqrt(normA) * Math.sqrt(normB));
}

function buildPublicSearchText(profile: PublicStudentProfile): string {
  const projectParts = profile.projects.flatMap((project) => [
    project.title,
    project.summary,
    project.role ?? "",
    project.subject ?? "",
    ...project.tags,
  ]);

  return [
    profile.name,
    profile.headline,
    profile.bio,
    profile.school ?? "",
    profile.researchMentorTopic ?? "",
    ...profile.skills,
    ...profile.subjects,
    ...projectParts,
  ]
    .filter(Boolean)
    .join(" ");
}

function computeKeywordScore(
  query: string,
  profile: PublicStudentProfile,
  publicText: string
): number {
  const normalizedQuery = query.trim().toLowerCase();
  if (!normalizedQuery) {
    return 0;
  }

  const normalizedText = publicText.toLowerCase();
  const queryAnalysis = tokenizeAndExpand(normalizedQuery);
  const profileAnalysis = tokenizeAndExpand(normalizedText);

  if (queryAnalysis.stemmed.length === 0 && queryAnalysis.clusters.length === 0) {
    return normalizedText.includes(normalizedQuery) ? 1 : 0;
  }

  const profileTokenSet = new Set(profileAnalysis.stemmed);
  const profileClusterSet = new Set(profileAnalysis.clusters);

  let matchedTokens = 0;
  for (const token of queryAnalysis.stemmed) {
    if (profileTokenSet.has(token)) {
      matchedTokens += 1;
    }
  }

  let matchedClusters = 0;
  for (const cluster of queryAnalysis.clusters) {
    if (profileClusterSet.has(cluster)) {
      matchedClusters += 1;
    }
  }

  const tokenRatio =
    queryAnalysis.stemmed.length > 0
      ? matchedTokens / queryAnalysis.stemmed.length
      : 0;
  const clusterRatio =
    queryAnalysis.clusters.length > 0
      ? matchedClusters / queryAnalysis.clusters.length
      : 0;

  const phraseBonus = normalizedText.includes(normalizedQuery) ? 0.25 : 0;
  const skillBoost = profile.skills.some((skill) =>
    normalizedQuery.includes(skill.toLowerCase())
  )
    ? 0.15
    : 0;

  return Math.min(1, tokenRatio * 0.55 + clusterRatio * 0.35 + phraseBonus + skillBoost);
}

function parseStoredEmbedding(raw: unknown): number[] | null {
  if (!Array.isArray(raw) || raw.length === 0) {
    return null;
  }
  return raw.every((value) => typeof value === "number") ? raw : null;
}

function collectFacets(profiles: PublicStudentProfile[]): DirectoryFacets {
  const skillsMap = new Map<string, string>();
  const subjectsMap = new Map<string, string>();
  const gradesMap = new Map<string, string>();

  for (const profile of profiles) {
    for (const skill of profile.skills) {
      const trimmed = skill.trim();
      if (trimmed && !skillsMap.has(trimmed.toLowerCase())) {
        skillsMap.set(trimmed.toLowerCase(), trimmed);
      }
    }
    for (const subject of profile.subjects) {
      const trimmed = subject.trim();
      if (trimmed && !subjectsMap.has(trimmed.toLowerCase())) {
        subjectsMap.set(trimmed.toLowerCase(), trimmed);
      }
    }
    if (profile.grade) {
      const trimmed = profile.grade.trim();
      if (trimmed && !gradesMap.has(trimmed.toLowerCase())) {
        gradesMap.set(trimmed.toLowerCase(), trimmed);
      }
    }
  }

  const sortAlpha = (a: string, b: string) => a.localeCompare(b);
  const sortGrades = (a: string, b: string) =>
    a.localeCompare(b, undefined, { numeric: true, sensitivity: "base" });

  return {
    skills: Array.from(skillsMap.values()).sort(sortAlpha),
    subjects: Array.from(subjectsMap.values()).sort(sortAlpha),
    grades: Array.from(gradesMap.values()).sort(sortGrades),
  };
}

function matchesStructuredFilters(
  profile: PublicStudentProfile,
  params: DirectoryQueryParams
): boolean {
  if (params.featuredOnly && !profile.isFeaturedResearcher) {
    return false;
  }

  const skillFilter = params.skill?.trim().toLowerCase();
  if (
    skillFilter &&
    !profile.skills.some((item) => item.trim().toLowerCase() === skillFilter)
  ) {
    return false;
  }

  const subjectFilter = params.subject?.trim().toLowerCase();
  if (
    subjectFilter &&
    !profile.subjects.some((item) => item.trim().toLowerCase() === subjectFilter)
  ) {
    return false;
  }

  const gradeFilter = params.grade?.trim().toLowerCase();
  if (
    gradeFilter &&
    (profile.grade ?? "").trim().toLowerCase() !== gradeFilter
  ) {
    return false;
  }

  return true;
}

/**
 * Queries consented, published public student profiles with strict privacy
 * sanitization, facet extraction, structured filtering, and featured-first
 * hybrid semantic + keyword ranking.
 */
export async function queryPublicProfiles(
  params: DirectoryQueryParams = {}
): Promise<DirectoryQueryResult> {
  const records = await prisma.studentProfile.findMany({
    where: {
      isPublic: true,
      isPublished: true,
    },
    orderBy: [{ isFeaturedResearcher: "desc" }, { updatedAt: "desc" }],
    select: {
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
      embeddingVector: true,
      updatedAt: true,
    },
  });

  const sanitizedEntries: Array<{
    profile: PublicStudentProfile;
    storedEmbedding: number[] | null;
  }> = [];

  for (const record of records) {
    const { embeddingVector, ...rawFields } = record;
    const sanitized = sanitizePublicProfile(rawFields as RawProfileRecord);
    if (sanitized) {
      sanitizedEntries.push({
        profile: sanitized,
        storedEmbedding: parseStoredEmbedding(embeddingVector),
      });
    }
  }

  const allPublicProfiles = sanitizedEntries.map((entry) => entry.profile);
  const facets = collectFacets(allPublicProfiles);

  const filteredEntries = sanitizedEntries.filter((entry) =>
    matchesStructuredFilters(entry.profile, params)
  );

  const query = params.q?.trim() ?? "";
  if (!query) {
    const sorted = filteredEntries
      .map((entry) => entry.profile)
      .sort((a, b) => {
        if (a.isFeaturedResearcher !== b.isFeaturedResearcher) {
          return Number(b.isFeaturedResearcher) - Number(a.isFeaturedResearcher);
        }
        return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
      });
    return { profiles: sorted, facets };
  }

  const queryEmbedding = await computeTextEmbedding(query);
  const fallbackQueryEmbedding = computeDeterministicEmbedding(query);

  const scored: Array<{ profile: PublicStudentProfile; score: number }> = [];

  for (const entry of filteredEntries) {
    const publicText = buildPublicSearchText(entry.profile);
    const keywordScore = computeKeywordScore(query, entry.profile, publicText);

    const canUseStored =
      entry.storedEmbedding !== null &&
      entry.storedEmbedding.length === queryEmbedding.length;

    const semanticScore = canUseStored
      ? Math.max(0, cosineSimilarity(queryEmbedding, entry.storedEmbedding!))
      : Math.max(
          0,
          cosineSimilarity(
            fallbackQueryEmbedding,
            computeDeterministicEmbedding(publicText)
          )
        );

    if (keywordScore <= 0 && semanticScore < MIN_SEMANTIC_THRESHOLD) {
      continue;
    }

    const combinedScore = semanticScore * 0.55 + keywordScore * 0.45;
    scored.push({ profile: entry.profile, score: combinedScore });
  }

  scored.sort((a, b) => {
    if (a.profile.isFeaturedResearcher !== b.profile.isFeaturedResearcher) {
      return (
        Number(b.profile.isFeaturedResearcher) -
        Number(a.profile.isFeaturedResearcher)
      );
    }
    if (Math.abs(b.score - a.score) > 0.0001) {
      return b.score - a.score;
    }
    return (
      new Date(b.profile.updatedAt).getTime() -
      new Date(a.profile.updatedAt).getTime()
    );
  });

  return {
    profiles: scored.map((item) => item.profile),
    facets,
  };
}
