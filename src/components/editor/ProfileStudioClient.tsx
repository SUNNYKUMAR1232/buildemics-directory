"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  Bot,
  CheckCircle2,
  ExternalLink,
  Eye,
  EyeOff,
  FileText,
  Globe,
  Link2,
  Loader2,
  Plus,
  Save,
  Send,
  ShieldCheck,
  Sparkles,
  StickyNote,
  Trash2,
  Upload,
  X,
} from "lucide-react";
import {
  ProfileUpdateInputSchema,
  type PrivacySettings,
  type ProfileLink,
  type ProjectItem,
} from "@/types/profile";

export interface StudioProfile {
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
  privacySettings: PrivacySettings;
  isPublic: boolean;
  isPublished: boolean;
  isFeaturedResearcher: boolean;
  researchMentorTopic: string | null;
  rawSourceText: string;
  updatedAt: string;
}

export interface StudioArtifact {
  id: string;
  type: "RESUME_PDF" | "PROJECT_LINK" | "PROJECT_FILE" | "PROJECT_NOTE";
  title: string;
  sourceUrl: string | null;
  extractedText: string;
  createdAt: string;
}

export interface ProfileStudioClientProps {
  initialProfile: StudioProfile;
  initialArtifacts: StudioArtifact[];
}

interface AgentTraceItem {
  agent: string;
  status?: string;
  summary: string;
  durationMs?: number;
}

const PIPELINE_AGENTS: ReadonlyArray<{
  name: string;
  description: string;
}> = [
  {
    name: "FactExtractor",
    description: "Extracting grounded facts from resume & project artifacts",
  },
  {
    name: "SkillNormalizer",
    description: "Normalizing technical skills & academic subjects",
  },
  {
    name: "CardCopywriter",
    description: "Drafting concise headline, bio & project summaries",
  },
  {
    name: "GroundingGuard",
    description: "Verifying zero hallucinated claims against your sources",
  },
];

const ARTIFACT_TYPE_LABELS: Record<StudioArtifact["type"], string> = {
  RESUME_PDF: "Resume PDF",
  PROJECT_LINK: "Project Link",
  PROJECT_FILE: "Project File",
  PROJECT_NOTE: "Project Note",
};

function createEmptyProject(): ProjectItem {
  return {
    title: "",
    summary: "",
    role: "",
    subject: "",
    url: "",
    tags: [],
    isBuildemicsResearch: false,
  };
}

function createEmptyLink(): ProfileLink {
  return { label: "", url: "" };
}

function normalizeTraceList(rawTrace: unknown): AgentTraceItem[] {
  if (!Array.isArray(rawTrace)) {
    return [];
  }

  return rawTrace
    .map((entry, index): AgentTraceItem | null => {
      if (typeof entry === "string") {
        return {
          agent: PIPELINE_AGENTS[index]?.name ?? `Step ${index + 1}`,
          status: "completed",
          summary: entry,
        };
      }
      if (entry && typeof entry === "object") {
        const record = entry as Record<string, unknown>;
        const agent =
          typeof record.agent === "string"
            ? record.agent
            : typeof record.name === "string"
              ? record.name
              : PIPELINE_AGENTS[index]?.name ?? `Step ${index + 1}`;
        const summary =
          typeof record.summary === "string"
            ? record.summary
            : typeof record.message === "string"
              ? record.message
              : typeof record.detail === "string"
                ? record.detail
                : "Completed";
        const status =
          typeof record.status === "string" ? record.status : "completed";
        const durationMs =
          typeof record.durationMs === "number" ? record.durationMs : undefined;
        return { agent, status, summary, durationMs };
      }
      return null;
    })
    .filter((item): item is AgentTraceItem => item !== null);
}

interface ToggleSwitchProps {
  id: string;
  checked: boolean;
  disabled?: boolean;
  label: string;
  description?: string;
  onChange: (next: boolean) => void;
}

function ToggleSwitch({
  id,
  checked,
  disabled = false,
  label,
  description,
  onChange,
}: ToggleSwitchProps) {
  return (
    <div className="flex items-start justify-between gap-4">
      <div className="space-y-0.5">
        <label
          htmlFor={id}
          className="cursor-pointer text-sm font-semibold text-ink"
        >
          {label}
        </label>
        {description ? (
          <p className="text-xs leading-relaxed text-ink/65">{description}</p>
        ) : null}
      </div>

      <button
        id={id}
        type="button"
        role="switch"
        aria-checked={checked}
        disabled={disabled}
        onClick={() => onChange(!checked)}
        className={`relative inline-flex h-7 w-12 shrink-0 cursor-pointer items-center rounded-full border-2 border-transparent transition-colors duration-200 focus:outline-none focus:ring-2 focus:ring-spark/40 disabled:cursor-not-allowed disabled:opacity-60 ${
          checked ? "bg-spark" : "bg-[#D5CFE8]"
        }`}
      >
        <span
          aria-hidden="true"
          className={`inline-block h-5 w-5 transform rounded-full bg-white shadow-sm transition-transform duration-200 ${
            checked ? "translate-x-5" : "translate-x-0.5"
          }`}
        />
      </button>
    </div>
  );
}

interface TagEditorProps {
  label: string;
  placeholder: string;
  items: string[];
  maxItems: number;
  onChange: (next: string[]) => void;
}

function TagEditor({
  label,
  placeholder,
  items,
  maxItems,
  onChange,
}: TagEditorProps) {
  const [draft, setDraft] = useState("");

  function commitTokens(raw: string) {
    const candidates = raw
      .split(",")
      .map((part) => part.trim())
      .filter(Boolean);
    if (candidates.length === 0) {
      return;
    }

    const existingLower = new Set(items.map((item) => item.toLowerCase()));
    const next = [...items];

    for (const candidate of candidates) {
      if (next.length >= maxItems) {
        break;
      }
      if (!existingLower.has(candidate.toLowerCase())) {
        existingLower.add(candidate.toLowerCase());
        next.push(candidate.slice(0, 50));
      }
    }

    onChange(next);
    setDraft("");
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <span className="text-xs font-semibold uppercase tracking-wide text-ink/75">
          {label}
        </span>
        <span className="text-xs text-ink/50">
          {items.length}/{maxItems}
        </span>
      </div>

      <div className="flex gap-2">
        <input
          type="text"
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === ",") {
              e.preventDefault();
              commitTokens(draft);
            }
          }}
          placeholder={placeholder}
          disabled={items.length >= maxItems}
          className="w-full rounded-xl border border-[#DDD5FA] bg-chalk/50 px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:bg-white focus:outline-none disabled:opacity-60"
        />
        <button
          type="button"
          onClick={() => commitTokens(draft)}
          disabled={!draft.trim() || items.length >= maxItems}
          className="inline-flex shrink-0 items-center gap-1 rounded-xl border border-[#DDD5FA] bg-white px-3.5 py-2 text-xs font-semibold text-spark transition hover:border-spark hover:bg-lavender disabled:opacity-50"
        >
          <Plus className="h-3.5 w-3.5" />
          Add
        </button>
      </div>

      {items.length > 0 ? (
        <div className="flex flex-wrap gap-1.5 pt-1">
          {items.map((item) => (
            <span
              key={item}
              className="inline-flex items-center gap-1 rounded-lg border border-[#DDD5FA] bg-lavender px-2.5 py-1 text-xs font-medium text-deep"
            >
              {item}
              <button
                type="button"
                aria-label={`Remove ${item}`}
                onClick={() =>
                  onChange(items.filter((current) => current !== item))
                }
                className="rounded p-0.5 text-deep/65 transition hover:bg-white/70 hover:text-spark"
              >
                <X className="h-3 w-3" />
              </button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs text-ink/45">No items added yet.</p>
      )}
    </div>
  );
}

/**
 * Interactive Profile Studio & Privacy Editor for authenticated Buildemics students.
 * Organizes public directory consent, artifact ingestion, 4-agent AI profile card
 * generation, per-field privacy switches, and draft/publish controls.
 */
export function ProfileStudioClient({
  initialProfile,
  initialArtifacts,
}: ProfileStudioClientProps) {
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  // Consent & publication state
  const [slug] = useState(initialProfile.slug);
  const [isPublic, setIsPublic] = useState(initialProfile.isPublic);
  const [isPublished, setIsPublished] = useState(initialProfile.isPublished);
  const [consentSaving, setConsentSaving] = useState(false);
  const [consentError, setConsentError] = useState<string | null>(null);

  // Artifacts & upload state
  const [artifacts, setArtifacts] = useState<StudioArtifact[]>(initialArtifacts);
  const [dragActive, setDragActive] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const [uploadWarning, setUploadWarning] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);
  const [deletingArtifactId, setDeletingArtifactId] = useState<string | null>(
    null
  );

  // Project Link form state
  const [linkTitle, setLinkTitle] = useState("");
  const [linkUrl, setLinkUrl] = useState("");
  const [linkNote, setLinkNote] = useState("");
  const [submittingLink, setSubmittingLink] = useState(false);

  // Project Note form state
  const [noteTitle, setNoteTitle] = useState("");
  const [noteUrl, setNoteUrl] = useState("");
  const [noteBody, setNoteBody] = useState("");
  const [submittingNote, setSubmittingNote] = useState(false);

  // AI Card Builder state
  const [generatingAI, setGeneratingAI] = useState(false);
  const [activeAgentIndex, setActiveAgentIndex] = useState(0);
  const [pipelineTrace, setPipelineTrace] = useState<AgentTraceItem[]>([]);
  const [aiWarnings, setAiWarnings] = useState<string[]>([]);
  const [aiError, setAiError] = useState<string | null>(null);
  const [aiSuccess, setAiSuccess] = useState<string | null>(null);

  // Editable profile fields
  const [name, setName] = useState(initialProfile.name);
  const [email, setEmail] = useState(initialProfile.email ?? "");
  const [school, setSchool] = useState(initialProfile.school ?? "");
  const [grade, setGrade] = useState(initialProfile.grade ?? "");
  const [headline, setHeadline] = useState(initialProfile.headline);
  const [bio, setBio] = useState(initialProfile.bio);
  const [skills, setSkills] = useState<string[]>(initialProfile.skills);
  const [subjects, setSubjects] = useState<string[]>(initialProfile.subjects);
  const [projects, setProjects] = useState<ProjectItem[]>(
    initialProfile.projects
  );
  const [links, setLinks] = useState<ProfileLink[]>(initialProfile.links);
  const [privacySettings, setPrivacySettings] = useState<PrivacySettings>(
    initialProfile.privacySettings
  );

  // Save / Publish feedback
  const [savingMode, setSavingMode] = useState<"draft" | "publish" | null>(
    null
  );
  const [saveError, setSaveError] = useState<string | null>(null);
  const [saveSuccess, setSaveSuccess] = useState<string | null>(null);

  useEffect(() => {
    if (!generatingAI) {
      return;
    }
    setActiveAgentIndex(0);
    const interval = window.setInterval(() => {
      setActiveAgentIndex((prev) =>
        prev < PIPELINE_AGENTS.length - 1 ? prev + 1 : prev
      );
    }, 900);

    return () => {
      window.clearInterval(interval);
    };
  }, [generatingAI]);

  const isLivePublicly = isPublic && isPublished;

  async function handleConsentToggle(nextValue: boolean) {
    setConsentError(null);
    setConsentSaving(true);

    try {
      const response = await fetch("/api/consent", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ isPublic: nextValue }),
      });

      const data = (await response.json()) as {
        isPublic?: boolean;
        error?: string;
      };

      if (!response.ok) {
        setConsentError(data.error ?? "Unable to update directory consent.");
        return;
      }

      setIsPublic(Boolean(data.isPublic));
    } catch {
      setConsentError("Network error while updating directory consent.");
    } finally {
      setConsentSaving(false);
    }
  }

  async function handleFileUpload(file: File | null) {
    if (!file) {
      return;
    }

    setUploadError(null);
    setUploadWarning(null);
    setUploadingFile(true);

    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("type", "RESUME_PDF");
      formData.append("title", file.name);

      const response = await fetch("/api/upload", {
        method: "POST",
        body: formData,
      });

      const data = (await response.json()) as {
        artifact?: StudioArtifact;
        warning?: string;
        error?: string;
      };

      if (!response.ok || !data.artifact) {
        setUploadError(data.error ?? "File upload failed.");
        return;
      }

      setArtifacts((prev) => [data.artifact!, ...prev]);
      if (data.warning) {
        setUploadWarning(data.warning);
      }
    } catch {
      setUploadError("Network error while uploading file.");
    } finally {
      setUploadingFile(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = "";
      }
    }
  }

  async function handleAddProjectLink(e: React.FormEvent) {
    e.preventDefault();
    setUploadError(null);
    setUploadWarning(null);
    setSubmittingLink(true);

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "PROJECT_LINK",
          title: linkTitle.trim(),
          sourceUrl: linkUrl.trim(),
          note: linkNote.trim() || undefined,
        }),
      });

      const data = (await response.json()) as {
        artifact?: StudioArtifact;
        error?: string;
      };

      if (!response.ok || !data.artifact) {
        setUploadError(data.error ?? "Unable to add project link.");
        return;
      }

      setArtifacts((prev) => [data.artifact!, ...prev]);
      setLinkTitle("");
      setLinkUrl("");
      setLinkNote("");
    } catch {
      setUploadError("Network error while adding project link.");
    } finally {
      setSubmittingLink(false);
    }
  }

  async function handleAddProjectNote(e: React.FormEvent) {
    e.preventDefault();
    setUploadError(null);
    setUploadWarning(null);
    setSubmittingNote(true);

    try {
      const response = await fetch("/api/upload", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "PROJECT_NOTE",
          title: noteTitle.trim(),
          sourceUrl: noteUrl.trim() || undefined,
          note: noteBody.trim(),
        }),
      });

      const data = (await response.json()) as {
        artifact?: StudioArtifact;
        error?: string;
      };

      if (!response.ok || !data.artifact) {
        setUploadError(data.error ?? "Unable to save project note.");
        return;
      }

      setArtifacts((prev) => [data.artifact!, ...prev]);
      setNoteTitle("");
      setNoteUrl("");
      setNoteBody("");
    } catch {
      setUploadError("Network error while saving project note.");
    } finally {
      setSubmittingNote(false);
    }
  }

  async function handleDeleteArtifact(artifactId: string) {
    setUploadError(null);
    setDeletingArtifactId(artifactId);

    try {
      const response = await fetch(
        `/api/upload?id=${encodeURIComponent(artifactId)}`,
        { method: "DELETE" }
      );
      const data = (await response.json()) as { error?: string };

      if (!response.ok) {
        setUploadError(data.error ?? "Unable to delete artifact.");
        return;
      }

      setArtifacts((prev) => prev.filter((item) => item.id !== artifactId));
    } catch {
      setUploadError("Network error while deleting artifact.");
    } finally {
      setDeletingArtifactId(null);
    }
  }

  async function handleGenerateProfileAI() {
    setAiError(null);
    setAiSuccess(null);
    setGeneratingAI(true);

    try {
      const response = await fetch("/api/generate-profile", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({}),
      });

      const data = (await response.json()) as {
        draft?: Record<string, unknown>;
        profile?: Record<string, unknown>;
        trace?: unknown;
        pipelineTrace?: unknown;
        warnings?: unknown;
        error?: string;
      };

      if (!response.ok) {
        setAiError(data.error ?? "AI profile generation failed.");
        return;
      }

      const generated = (data.draft ?? data.profile ?? {}) as Record<
        string,
        unknown
      >;

      if (typeof generated.name === "string" && generated.name.trim()) {
        setName(generated.name.trim());
      }
      if (typeof generated.school === "string") {
        setSchool(generated.school);
      } else if (generated.school === null) {
        setSchool("");
      }
      if (typeof generated.grade === "string") {
        setGrade(generated.grade);
      } else if (generated.grade === null) {
        setGrade("");
      }
      if (typeof generated.headline === "string" && generated.headline.trim()) {
        setHeadline(generated.headline.trim());
      }
      if (typeof generated.bio === "string") {
        setBio(generated.bio);
      }
      if (Array.isArray(generated.skills)) {
        setSkills(
          generated.skills.filter((s): s is string => typeof s === "string")
        );
      }
      if (Array.isArray(generated.subjects)) {
        setSubjects(
          generated.subjects.filter((s): s is string => typeof s === "string")
        );
      }
      if (Array.isArray(generated.projects)) {
        setProjects(
          generated.projects.map((raw) => {
            const p = (raw ?? {}) as Record<string, unknown>;
            return {
              title: typeof p.title === "string" ? p.title : "",
              summary: typeof p.summary === "string" ? p.summary : "",
              role: typeof p.role === "string" ? p.role : "",
              subject: typeof p.subject === "string" ? p.subject : "",
              url: typeof p.url === "string" ? p.url : "",
              tags: Array.isArray(p.tags)
                ? p.tags.filter((t): t is string => typeof t === "string")
                : [],
              isBuildemicsResearch: Boolean(p.isBuildemicsResearch),
            };
          })
        );
      }
      if (Array.isArray(generated.links)) {
        setLinks(
          generated.links
            .map((raw) => {
              const l = (raw ?? {}) as Record<string, unknown>;
              return {
                label: typeof l.label === "string" ? l.label : "",
                url: typeof l.url === "string" ? l.url : "",
              };
            })
            .filter((l) => l.label || l.url)
        );
      }

      const traceList = normalizeTraceList(data.trace ?? data.pipelineTrace);
      setPipelineTrace(
        traceList.length > 0
          ? traceList
          : PIPELINE_AGENTS.map((agent) => ({
              agent: agent.name,
              status: "completed",
              summary: agent.description,
            }))
      );

      const warningList = Array.isArray(data.warnings)
        ? data.warnings.filter((w): w is string => typeof w === "string")
        : [];
      setAiWarnings(warningList);
      setAiSuccess(
        "AI profile draft populated below. Review every field and click Save Draft or Publish to Directory."
      );
    } catch {
      setAiError("Network error while running the AI Card Builder.");
    } finally {
      setGeneratingAI(false);
    }
  }

  function updateProjectAt(index: number, patch: Partial<ProjectItem>) {
    setProjects((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  function updateLinkAt(index: number, patch: Partial<ProfileLink>) {
    setLinks((prev) =>
      prev.map((item, idx) => (idx === index ? { ...item, ...patch } : item))
    );
  }

  async function handleSaveProfile(publishTarget: boolean) {
    setSaveError(null);
    setSaveSuccess(null);

    const payload = {
      name: name.trim(),
      email: email.trim() ? email.trim() : null,
      school: school.trim() ? school.trim() : null,
      grade: grade.trim() ? grade.trim() : null,
      headline: headline.trim(),
      bio: bio.trim(),
      skills,
      subjects,
      projects: projects.map((project) => ({
        title: project.title.trim(),
        summary: project.summary.trim(),
        role: project.role?.trim() || null,
        subject: project.subject?.trim() || null,
        url: project.url?.trim() || "",
        tags: project.tags,
        isBuildemicsResearch: Boolean(project.isBuildemicsResearch),
      })),
      links: links.map((link) => ({
        label: link.label.trim(),
        url: link.url.trim(),
      })),
      privacySettings,
      isPublished: publishTarget,
    };

    const validation = ProfileUpdateInputSchema.safeParse(payload);
    if (!validation.success) {
      const issue = validation.error.issues[0];
      const fieldPath = issue?.path?.length ? `${issue.path.join(".")}: ` : "";
      setSaveError(
        `${fieldPath}${issue?.message ?? "Please review highlighted fields."}`
      );
      return;
    }

    setSavingMode(publishTarget ? "publish" : "draft");
    try {
      const response = await fetch("/api/profile", {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(validation.data),
      });

      const data = (await response.json()) as {
        profile?: { isPublished?: boolean };
        error?: string;
      };

      if (!response.ok) {
        setSaveError(data.error ?? "Unable to save profile.");
        return;
      }

      const nextPublished = Boolean(data.profile?.isPublished ?? publishTarget);
      setIsPublished(nextPublished);
      setSaveSuccess(
        nextPublished
          ? isPublic
            ? "Profile published! Your card is now live in the Buildemics public directory."
            : "Profile marked as Published. Turn on Public Directory Consent in Section 1 to make it visible publicly."
          : "Draft saved securely."
      );
    } catch {
      setSaveError("Network error while saving profile.");
    } finally {
      setSavingMode(null);
    }
  }

  return (
    <div className="mx-auto max-w-5xl space-y-8 px-4 py-8 sm:px-6">
      {/* Studio intro */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
            Profile Studio &amp; Privacy
          </h1>
          <p className="mt-1 text-sm text-ink/70">
            Upload your resume or projects, generate a grounded AI profile card,
            and control exactly what appears in the public directory.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {initialProfile.isFeaturedResearcher ? (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender px-3 py-1 text-xs font-semibold text-spark">
              <Sparkles className="h-3.5 w-3.5" />
              Buildemics Researcher
            </span>
          ) : null}
          <span
            className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
              isLivePublicly
                ? "bg-emerald-50 text-emerald-700"
                : "bg-white text-ink/75 border border-[#E3DFF5]"
            }`}
          >
            {isLivePublicly ? "Live in Directory" : isPublished ? "Published (Consent Off)" : "Draft Mode"}
          </span>
        </div>
      </div>

      {/* SECTION 1: Public Directory Consent Toggle */}
      <section className="brand-card-lavender p-6">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-spark text-white shadow-sm">
              <Globe className="h-4 w-4" />
            </span>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-deep/75">
                Step 1 · Consent
              </span>
              <h2 className="text-lg font-bold text-ink">
                Public Directory Consent
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <span
              className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-xs font-semibold ${
                isPublic
                  ? "bg-emerald-100/90 text-emerald-800"
                  : "bg-white text-ink/75 border border-[#DDD5FA]"
              }`}
            >
              {isPublic ? (
                <>
                  <Eye className="h-3.5 w-3.5" />
                  Visible when Published
                </>
              ) : (
                <>
                  <EyeOff className="h-3.5 w-3.5" />
                  Hidden / Private
                </>
              )}
            </span>

            {isLivePublicly ? (
              <Link
                href={`/students/${slug}`}
                className="inline-flex items-center gap-1.5 rounded-xl bg-spark px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm transition hover:bg-deep"
              >
                <span>View Live Profile</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        </div>

        <div className="mt-5 rounded-xl border border-[#DDD5FA] bg-white p-4">
          <ToggleSwitch
            id="public-consent-switch"
            checked={isPublic}
            disabled={consentSaving}
            label="Show my profile in the Buildemics public directory."
            description="Optional and private by default—separate from joining a Buildemics programme. If you opt in and publish, your profile can be viewed and shared publicly and may appear in search engines and AI search. Turn this off any time to remove it from the Buildemics directory; external search indexes may take time to refresh."
            onChange={handleConsentToggle}
          />
          {consentSaving ? (
            <p className="mt-2 flex items-center gap-1.5 text-xs font-medium text-spark">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Saving consent preference...
            </p>
          ) : null}
          {consentError ? (
            <p className="mt-2 text-xs font-medium text-rose-600">
              {consentError}
            </p>
          ) : null}
        </div>
      </section>

      {/* SECTION 2: Upload Resume & Projects */}
      <section className="brand-card p-6 space-y-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lavender text-spark">
            <Upload className="h-4 w-4" />
          </span>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-ink/55">
              Step 2 · Sources
            </span>
            <h2 className="text-lg font-bold text-ink">
              Upload Resume &amp; Projects
            </h2>
          </div>
        </div>

        {uploadError ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{uploadError}</span>
          </div>
        ) : null}

        {uploadWarning ? (
          <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs font-medium text-amber-800">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{uploadWarning}</span>
          </div>
        ) : null}

        {/* PDF Resume dropzone */}
        <div
          onDragOver={(e) => {
            e.preventDefault();
            setDragActive(true);
          }}
          onDragLeave={() => setDragActive(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragActive(false);
            const dropped = e.dataTransfer.files?.[0] ?? null;
            void handleFileUpload(dropped);
          }}
          className={`flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-8 text-center transition ${
            dragActive
              ? "border-spark bg-lavender"
              : "border-[#DDD5FA] bg-chalk/50 hover:border-spark/60"
          }`}
        >
          <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-white text-spark shadow-sm">
            {uploadingFile ? (
              <Loader2 className="h-5 w-5 animate-spin" />
            ) : (
              <FileText className="h-5 w-5" />
            )}
          </div>
          <p className="mt-3 text-sm font-semibold text-ink">
            {uploadingFile
              ? "Extracting text from file..."
              : "Drop your PDF resume here, or browse to upload"}
          </p>
          <p className="mt-1 text-xs text-ink/60">
            Supports PDF, TXT, or Markdown up to 5MB. Extracted text stays
            grounded for the AI Card Builder.
          </p>

          <input
            ref={fileInputRef}
            type="file"
            accept=".pdf,.txt,.md,.markdown,application/pdf,text/plain,text/markdown"
            onChange={(e) => {
              const selected = e.target.files?.[0] ?? null;
              void handleFileUpload(selected);
            }}
            className="sr-only"
            id="resume-file-input"
          />
          <label
            htmlFor="resume-file-input"
            className="mt-4 inline-flex cursor-pointer items-center gap-2 rounded-xl bg-spark px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-deep"
          >
            <Upload className="h-3.5 w-3.5" />
            Choose Resume File
          </label>
        </div>

        {/* Project Link & Project Note forms */}
        <div className="grid gap-5 lg:grid-cols-2">
          <form
            onSubmit={handleAddProjectLink}
            className="space-y-3 rounded-2xl border border-[#E3DFF5] bg-chalk/40 p-4"
          >
            <div className="flex items-center gap-2">
              <Link2 className="h-4 w-4 text-spark" />
              <h3 className="text-sm font-bold text-ink">Add Project Link</h3>
            </div>

            <input
              type="text"
              required
              maxLength={160}
              value={linkTitle}
              onChange={(e) => setLinkTitle(e.target.value)}
              placeholder="Project title (e.g., Solar Microgrid Forecaster)"
              className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
            />
            <input
              type="url"
              required
              value={linkUrl}
              onChange={(e) => setLinkUrl(e.target.value)}
              placeholder="https://github.com/..."
              className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
            />
            <textarea
              rows={2}
              value={linkNote}
              onChange={(e) => setLinkNote(e.target.value)}
              placeholder="Optional context note (tools used, outcome, role)"
              className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
            />

            <button
              type="submit"
              disabled={submittingLink}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5FA] bg-white px-4 py-2 text-xs font-semibold text-spark transition hover:border-spark hover:bg-lavender disabled:opacity-60"
            >
              {submittingLink ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Add Project Link
            </button>
          </form>

          <form
            onSubmit={handleAddProjectNote}
            className="space-y-3 rounded-2xl border border-[#E3DFF5] bg-chalk/40 p-4"
          >
            <div className="flex items-center gap-2">
              <StickyNote className="h-4 w-4 text-spark" />
              <h3 className="text-sm font-bold text-ink">Add Project Note</h3>
            </div>

            <input
              type="text"
              required
              maxLength={160}
              value={noteTitle}
              onChange={(e) => setNoteTitle(e.target.value)}
              placeholder="Note title (e.g., Robotics Competition Summary)"
              className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
            />
            <input
              type="url"
              value={noteUrl}
              onChange={(e) => setNoteUrl(e.target.value)}
              placeholder="Optional URL (https://...)"
              className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
            />
            <textarea
              rows={2}
              required
              value={noteBody}
              onChange={(e) => setNoteBody(e.target.value)}
              placeholder="Describe what you built, methods, metrics, or coursework..."
              className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
            />

            <button
              type="submit"
              disabled={submittingNote}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5FA] bg-white px-4 py-2 text-xs font-semibold text-spark transition hover:border-spark hover:bg-lavender disabled:opacity-60"
            >
              {submittingNote ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Plus className="h-3.5 w-3.5" />
              )}
              Add Project Note
            </button>
          </form>
        </div>

        {/* Uploaded artifacts list */}
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-ink">
              Uploaded Sources ({artifacts.length})
            </h3>
            <span className="text-xs text-ink/55">
              Used directly by the AI Card Builder
            </span>
          </div>

          {artifacts.length === 0 ? (
            <div className="rounded-xl border border-[#E3DFF5] bg-chalk/40 px-4 py-6 text-center text-xs text-ink/60">
              No artifacts uploaded yet. Upload a PDF resume, add a project
              link, or jot a project note above.
            </div>
          ) : (
            <ul className="space-y-2.5">
              {artifacts.map((artifact) => (
                <li
                  key={artifact.id}
                  className="flex flex-col justify-between gap-3 rounded-xl border border-[#E3DFF5] bg-white p-3.5 sm:flex-row sm:items-start"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-lavender px-2 py-0.5 text-[11px] font-semibold text-deep">
                        {ARTIFACT_TYPE_LABELS[artifact.type]}
                      </span>
                      <span className="truncate text-sm font-semibold text-ink">
                        {artifact.title}
                      </span>
                    </div>

                    {artifact.sourceUrl ? (
                      <a
                        href={artifact.sourceUrl}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex items-center gap-1 text-xs font-medium text-spark hover:underline"
                      >
                        <span className="max-w-md truncate">
                          {artifact.sourceUrl}
                        </span>
                        <ExternalLink className="h-3 w-3 shrink-0" />
                      </a>
                    ) : null}

                    {artifact.extractedText ? (
                      <p className="line-clamp-2 text-xs text-ink/65">
                        {artifact.extractedText}
                      </p>
                    ) : (
                      <p className="text-xs italic text-ink/45">
                        No extracted text available.
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => handleDeleteArtifact(artifact.id)}
                    disabled={deletingArtifactId === artifact.id}
                    aria-label={`Delete ${artifact.title}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-[#E3DFF5] px-2.5 py-1.5 text-xs font-medium text-ink/70 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700 disabled:opacity-50"
                  >
                    {deletingArtifactId === artifact.id ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Trash2 className="h-3.5 w-3.5" />
                    )}
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {/* SECTION 3: AI Card Builder */}
      <section className="brand-card-lavender p-6 space-y-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2.5">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5C1FD0] to-[#2F1AA3] text-white shadow-sm">
              <Bot className="h-4 w-4" />
            </span>
            <div>
              <span className="text-xs font-semibold uppercase tracking-wider text-deep/75">
                Step 3 · Grounded Multi-Agent Pipeline
              </span>
              <h2 className="text-lg font-bold text-ink">AI Card Builder</h2>
            </div>
          </div>

          <button
            type="button"
            onClick={handleGenerateProfileAI}
            disabled={generatingAI}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-spark px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-deep disabled:opacity-65"
          >
            {generatingAI ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            {generatingAI
              ? "Running Nano-Agents..."
              : "Generate Profile Card with AI"}
          </button>
        </div>

        <p className="text-xs leading-relaxed text-deep/80">
          Runs our 4-agent pipeline (
          <span className="font-semibold">
            FactExtractor → SkillNormalizer → CardCopywriter → GroundingGuard
          </span>
          ) strictly grounded on your uploaded resume, project links, and notes.
        </p>

        {/* Live 4-agent pipeline progress */}
        {generatingAI ? (
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
            {PIPELINE_AGENTS.map((agent, index) => {
              const isDone = index < activeAgentIndex;
              const isCurrent = index === activeAgentIndex;

              return (
                <div
                  key={agent.name}
                  className={`rounded-xl border p-3.5 transition ${
                    isCurrent
                      ? "border-spark bg-white shadow-sm"
                      : isDone
                        ? "border-emerald-200 bg-white/90"
                        : "border-[#DDD5FA] bg-white/60 opacity-70"
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-ink">
                      {agent.name}
                    </span>
                    {isDone ? (
                      <CheckCircle2 className="h-4 w-4 text-emerald-600" />
                    ) : isCurrent ? (
                      <Loader2 className="h-4 w-4 animate-spin text-spark" />
                    ) : (
                      <span className="h-2 w-2 rounded-full bg-[#C9B7F5]" />
                    )}
                  </div>
                  <p className="mt-1.5 text-[11px] leading-snug text-ink/65">
                    {agent.description}
                  </p>
                </div>
              );
            })}
          </div>
        ) : null}

        {aiError ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{aiError}</span>
          </div>
        ) : null}

        {aiSuccess ? (
          <div className="flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{aiSuccess}</span>
          </div>
        ) : null}

        {aiWarnings.length > 0 ? (
          <div className="rounded-xl border border-amber-200 bg-amber-50 p-4 space-y-1.5">
            <div className="flex items-center gap-1.5 text-xs font-bold text-amber-800">
              <AlertTriangle className="h-4 w-4 shrink-0" />
              Grounding &amp; Extraction Warnings
            </div>
            <ul className="list-disc space-y-1 pl-5 text-xs text-amber-800">
              {aiWarnings.map((warning, idx) => (
                <li key={`${warning}-${idx}`}>{warning}</li>
              ))}
            </ul>
          </div>
        ) : null}

        {pipelineTrace.length > 0 && !generatingAI ? (
          <div className="rounded-xl border border-[#DDD5FA] bg-white p-4 space-y-2.5">
            <h3 className="text-xs font-bold uppercase tracking-wider text-deep/75">
              Pipeline Trace
            </h3>
            <div className="grid gap-2 sm:grid-cols-2">
              {pipelineTrace.map((step, idx) => (
                <div
                  key={`${step.agent}-${idx}`}
                  className="rounded-lg border border-[#E3DFF5] bg-chalk/40 px-3 py-2"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-ink">
                      <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                      {step.agent}
                    </span>
                    {step.durationMs !== undefined ? (
                      <span className="text-[11px] text-ink/50">
                        {step.durationMs}ms
                      </span>
                    ) : null}
                  </div>
                  <p className="mt-1 text-xs text-ink/70">{step.summary}</p>
                </div>
              ))}
            </div>
          </div>
        ) : null}
      </section>

      {/* SECTION 4: Editable Profile & Per-Field Privacy */}
      <section className="brand-card p-6 space-y-6">
        <div className="flex items-center gap-2.5">
          <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-lavender text-spark">
            <ShieldCheck className="h-4 w-4" />
          </span>
          <div>
            <span className="text-xs font-semibold uppercase tracking-wider text-ink/55">
              Step 4 · Review, Privacy &amp; Publish
            </span>
            <h2 className="text-lg font-bold text-ink">
              Editable Profile &amp; Per-Field Privacy
            </h2>
          </div>
        </div>

        {/* Basic info */}
        <div className="grid gap-4 sm:grid-cols-2">
          <div className="space-y-1.5">
            <label
              htmlFor="profile-name"
              className="text-xs font-semibold uppercase tracking-wide text-ink/75"
            >
              Full Name *
            </label>
            <input
              id="profile-name"
              type="text"
              required
              maxLength={120}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full rounded-xl border border-[#DDD5FA] bg-chalk/50 px-3.5 py-2 text-sm text-ink focus:border-spark focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-email"
              className="text-xs font-semibold uppercase tracking-wide text-ink/75"
            >
              Contact Email
            </label>
            <input
              id="profile-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="student@example.edu"
              className="w-full rounded-xl border border-[#DDD5FA] bg-chalk/50 px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-school"
              className="text-xs font-semibold uppercase tracking-wide text-ink/75"
            >
              School
            </label>
            <input
              id="profile-school"
              type="text"
              maxLength={160}
              value={school}
              onChange={(e) => setSchool(e.target.value)}
              placeholder="e.g., Oakridge High School"
              className="w-full rounded-xl border border-[#DDD5FA] bg-chalk/50 px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <label
              htmlFor="profile-grade"
              className="text-xs font-semibold uppercase tracking-wide text-ink/75"
            >
              Grade
            </label>
            <input
              id="profile-grade"
              type="text"
              maxLength={40}
              value={grade}
              onChange={(e) => setGrade(e.target.value)}
              placeholder="e.g., Grade 11"
              className="w-full rounded-xl border border-[#DDD5FA] bg-chalk/50 px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Headline & Bio */}
        <div className="space-y-4">
          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="profile-headline"
                className="text-xs font-semibold uppercase tracking-wide text-ink/75"
              >
                Headline *
              </label>
              <span className="text-xs text-ink/45">
                {headline.length}/220
              </span>
            </div>
            <input
              id="profile-headline"
              type="text"
              required
              maxLength={220}
              value={headline}
              onChange={(e) => setHeadline(e.target.value)}
              placeholder="e.g., High school climate researcher building PINN weather models in PyTorch"
              className="w-full rounded-xl border border-[#DDD5FA] bg-chalk/50 px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:bg-white focus:outline-none"
            />
          </div>

          <div className="space-y-1.5">
            <div className="flex items-center justify-between">
              <label
                htmlFor="profile-bio"
                className="text-xs font-semibold uppercase tracking-wide text-ink/75"
              >
                Bio
              </label>
              <span className="text-xs text-ink/45">{bio.length}/1200</span>
            </div>
            <textarea
              id="profile-bio"
              rows={4}
              maxLength={1200}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Concise, grounded summary of your research focus, technical work, and academic interests..."
              className="w-full rounded-xl border border-[#DDD5FA] bg-chalk/50 px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:bg-white focus:outline-none"
            />
          </div>
        </div>

        {/* Skills & Subjects */}
        <div className="grid gap-5 sm:grid-cols-2">
          <TagEditor
            label="Skills"
            placeholder="Type a skill and press Enter..."
            items={skills}
            maxItems={20}
            onChange={setSkills}
          />
          <TagEditor
            label="Subjects"
            placeholder="Type a subject and press Enter..."
            items={subjects}
            maxItems={10}
            onChange={setSubjects}
          />
        </div>

        {/* Projects Editor */}
        <div className="space-y-3 border-t border-[#F0ECFB] pt-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-ink">
                Projects ({projects.length}/12)
              </h3>
              <p className="text-xs text-ink/60">
                Showcase research papers, engineering builds, or class projects.
              </p>
            </div>
            <button
              type="button"
              disabled={projects.length >= 12}
              onClick={() =>
                setProjects((prev) => [...prev, createEmptyProject()])
              }
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5FA] bg-white px-3.5 py-2 text-xs font-semibold text-spark transition hover:border-spark hover:bg-lavender disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Project
            </button>
          </div>

          {projects.length === 0 ? (
            <p className="rounded-xl border border-[#E3DFF5] bg-chalk/40 px-4 py-4 text-xs text-ink/55">
              No projects added yet. Use AI Card Builder or click &quot;Add
              Project&quot; to add one manually.
            </p>
          ) : (
            <div className="space-y-4">
              {projects.map((project, idx) => (
                <div
                  key={idx}
                  className="space-y-3 rounded-2xl border border-[#E3DFF5] bg-chalk/35 p-4"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold uppercase tracking-wide text-ink/65">
                        Project #{idx + 1}
                      </span>
                      {project.isBuildemicsResearch ? (
                        <span className="rounded-full bg-lavender px-2.5 py-0.5 text-[11px] font-semibold text-spark">
                          Buildemics Research
                        </span>
                      ) : null}
                    </div>
                    <button
                      type="button"
                      onClick={() =>
                        setProjects((prev) =>
                          prev.filter((_, currentIdx) => currentIdx !== idx)
                        )
                      }
                      className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-medium text-ink/65 transition hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Remove
                    </button>
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <input
                      type="text"
                      maxLength={160}
                      value={project.title}
                      onChange={(e) =>
                        updateProjectAt(idx, { title: e.target.value })
                      }
                      placeholder="Project title *"
                      className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={120}
                      value={project.role ?? ""}
                      onChange={(e) =>
                        updateProjectAt(idx, { role: e.target.value })
                      }
                      placeholder="Your role (e.g., Lead Researcher)"
                      className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
                    />
                    <input
                      type="text"
                      maxLength={80}
                      value={project.subject ?? ""}
                      onChange={(e) =>
                        updateProjectAt(idx, { subject: e.target.value })
                      }
                      placeholder="Subject (e.g., Computational Biology)"
                      className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
                    />
                    <input
                      type="url"
                      value={project.url ?? ""}
                      onChange={(e) =>
                        updateProjectAt(idx, { url: e.target.value })
                      }
                      placeholder="Project URL (https://...)"
                      className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
                    />
                  </div>

                  <textarea
                    rows={2}
                    maxLength={800}
                    value={project.summary}
                    onChange={(e) =>
                      updateProjectAt(idx, { summary: e.target.value })
                    }
                    placeholder="Concise summary of problem, approach, and measurable result *"
                    className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
                  />

                  <input
                    type="text"
                    value={project.tags.join(", ")}
                    onChange={(e) =>
                      updateProjectAt(idx, {
                        tags: e.target.value
                          .split(",")
                          .map((t) => t.trim())
                          .filter(Boolean)
                          .slice(0, 8),
                      })
                    }
                    placeholder="Tags (comma-separated, e.g., Python, PyTorch, Open Data)"
                    className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3 py-2 text-xs text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
                  />
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Links Editor */}
        <div className="space-y-3 border-t border-[#F0ECFB] pt-5">
          <div className="flex items-center justify-between">
            <div>
              <h3 className="text-sm font-bold text-ink">
                Links ({links.length}/10)
              </h3>
              <p className="text-xs text-ink/60">
                GitHub, Google Scholar, portfolio website, or published preprints.
              </p>
            </div>
            <button
              type="button"
              disabled={links.length >= 10}
              onClick={() => setLinks((prev) => [...prev, createEmptyLink()])}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5FA] bg-white px-3.5 py-2 text-xs font-semibold text-spark transition hover:border-spark hover:bg-lavender disabled:opacity-50"
            >
              <Plus className="h-3.5 w-3.5" />
              Add Link
            </button>
          </div>

          {links.length === 0 ? (
            <p className="rounded-xl border border-[#E3DFF5] bg-chalk/40 px-4 py-4 text-xs text-ink/55">
              No external links added yet.
            </p>
          ) : (
            <div className="space-y-2.5">
              {links.map((link, idx) => (
                <div
                  key={idx}
                  className="flex flex-col gap-2 rounded-xl border border-[#E3DFF5] bg-chalk/35 p-3 sm:flex-row sm:items-center"
                >
                  <input
                    type="text"
                    maxLength={60}
                    value={link.label}
                    onChange={(e) =>
                      updateLinkAt(idx, { label: e.target.value })
                    }
                    placeholder="Label (e.g., GitHub)"
                    className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none sm:w-44 sm:shrink-0"
                  />
                  <input
                    type="url"
                    value={link.url}
                    onChange={(e) => updateLinkAt(idx, { url: e.target.value })}
                    placeholder="https://..."
                    className="w-full rounded-xl border border-[#DDD5FA] bg-white px-3 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setLinks((prev) =>
                        prev.filter((_, currentIdx) => currentIdx !== idx)
                      )
                    }
                    aria-label="Remove link"
                    className="inline-flex shrink-0 items-center justify-center gap-1 rounded-xl border border-[#E3DFF5] bg-white px-3 py-2 text-xs font-medium text-ink/70 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-700"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    Remove
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Per-Field Privacy Switches */}
        <div className="space-y-4 rounded-2xl border border-[#DDD5FA] bg-lavender/65 p-5">
          <div>
            <h3 className="text-sm font-bold text-ink">
              Per-Field Privacy Controls
            </h3>
            <p className="text-xs text-ink/70">
              Stripped server-side before your profile ever reaches the public
              directory, JSON-LD, or llms.txt.
            </p>
          </div>

          <div className="space-y-3.5 rounded-xl border border-[#DDD5FA] bg-white p-4">
            <ToggleSwitch
              id="privacy-hide-school"
              checked={privacySettings.hideSchool}
              label="Hide school name from public directory"
              onChange={(checked) =>
                setPrivacySettings((prev) => ({
                  ...prev,
                  hideSchool: checked,
                }))
              }
            />
            <div className="border-t border-[#F0ECFB] pt-3.5">
              <ToggleSwitch
                id="privacy-hide-email"
                checked={privacySettings.hideEmail}
                label="Hide email from public directory"
                onChange={(checked) =>
                  setPrivacySettings((prev) => ({
                    ...prev,
                    hideEmail: checked,
                  }))
                }
              />
            </div>
            <div className="border-t border-[#F0ECFB] pt-3.5">
              <ToggleSwitch
                id="privacy-hide-grade"
                checked={privacySettings.hideGrade}
                label="Hide grade from public directory"
                onChange={(checked) =>
                  setPrivacySettings((prev) => ({
                    ...prev,
                    hideGrade: checked,
                  }))
                }
              />
            </div>
          </div>
        </div>

        {/* Validation / Save Feedback */}
        {saveError ? (
          <div className="flex items-start gap-2 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <span>{saveError}</span>
          </div>
        ) : null}

        {saveSuccess ? (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-xs font-medium text-emerald-800">
            <span className="inline-flex items-center gap-2">
              <CheckCircle2 className="h-4 w-4 shrink-0" />
              {saveSuccess}
            </span>
            {isLivePublicly ? (
              <Link
                href={`/students/${slug}`}
                className="inline-flex items-center gap-1 font-semibold text-spark hover:underline"
              >
                View Live Profile
                <ExternalLink className="h-3.5 w-3.5" />
              </Link>
            ) : null}
          </div>
        ) : null}

        {/* Save Draft / Publish Buttons */}
        <div className="flex flex-col-reverse gap-3 border-t border-[#F0ECFB] pt-5 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-xs text-ink/55">
            Current status:{" "}
            <span className="font-semibold text-ink">
              {isPublished ? "Published" : "Draft"}
            </span>
            {" · "}
            Consent:{" "}
            <span className="font-semibold text-ink">
              {isPublic ? "Opted In" : "Private"}
            </span>
          </p>

          <div className="flex flex-col gap-2.5 sm:flex-row">
            <button
              type="button"
              disabled={savingMode !== null}
              onClick={() => handleSaveProfile(false)}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#DDD5FA] bg-white px-5 py-2.5 text-sm font-semibold text-ink transition hover:border-spark hover:text-spark disabled:opacity-60"
            >
              {savingMode === "draft" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              Save Draft
            </button>

            <button
              type="button"
              disabled={savingMode !== null}
              onClick={() => handleSaveProfile(true)}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-spark px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-deep disabled:opacity-60"
            >
              {savingMode === "publish" ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Send className="h-4 w-4" />
              )}
              Publish to Directory
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
