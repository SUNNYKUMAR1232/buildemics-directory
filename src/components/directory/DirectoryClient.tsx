"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import {
  Filter,
  Loader2,
  RotateCcw,
  Search,
  SearchX,
  Sparkles,
  X,
} from "lucide-react";
import { ProfileCard } from "@/components/directory/ProfileCard";
import type { DirectoryFacets } from "@/lib/search";
import type { PublicStudentProfile } from "@/types/profile";

export interface DirectoryClientProps {
  initialProfiles: PublicStudentProfile[];
  initialFacets: DirectoryFacets;
  initialQuery?: string;
  initialSkill?: string;
  initialSubject?: string;
  initialGrade?: string;
  initialFeaturedOnly?: boolean;
}

const MAX_QUICK_SKILLS = 6;
const SEARCH_DEBOUNCE_MS = 220;

function buildFilterKey(filters: {
  q: string;
  skill: string;
  subject: string;
  grade: string;
  featuredOnly: boolean;
}): string {
  return JSON.stringify([
    filters.q.trim(),
    filters.skill,
    filters.subject,
    filters.grade,
    filters.featuredOnly,
  ]);
}

/**
 * Interactive client directory with hybrid semantic search, structured facet
 * filters, Buildemics Researcher toggle, and responsive 1/2/3-column grid.
 */
export function DirectoryClient({
  initialProfiles,
  initialFacets,
  initialQuery = "",
  initialSkill = "",
  initialSubject = "",
  initialGrade = "",
  initialFeaturedOnly = false,
}: DirectoryClientProps) {
  const [query, setQuery] = useState(initialQuery);
  const [selectedSkill, setSelectedSkill] = useState(initialSkill);
  const [selectedSubject, setSelectedSubject] = useState(initialSubject);
  const [selectedGrade, setSelectedGrade] = useState(initialGrade);
  const [featuredOnly, setFeaturedOnly] = useState(initialFeaturedOnly);

  const [profiles, setProfiles] =
    useState<PublicStudentProfile[]>(initialProfiles);
  const [facets, setFacets] = useState<DirectoryFacets>(initialFacets);
  const [isLoading, setIsLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const lastServerKeyRef = useRef(
    buildFilterKey({
      q: initialQuery,
      skill: initialSkill,
      subject: initialSubject,
      grade: initialGrade,
      featuredOnly: initialFeaturedOnly,
    })
  );

  // Sync state when SSR props change via Link navigation (e.g. hero query chips).
  useEffect(() => {
    const incomingKey = buildFilterKey({
      q: initialQuery,
      skill: initialSkill,
      subject: initialSubject,
      grade: initialGrade,
      featuredOnly: initialFeaturedOnly,
    });
    if (incomingKey === lastServerKeyRef.current) {
      return;
    }

    lastServerKeyRef.current = incomingKey;
    setQuery(initialQuery);
    setSelectedSkill(initialSkill);
    setSelectedSubject(initialSubject);
    setSelectedGrade(initialGrade);
    setFeaturedOnly(initialFeaturedOnly);
    setProfiles(initialProfiles);
    setFacets(initialFacets);
    setErrorMessage(null);
  }, [
    initialProfiles,
    initialFacets,
    initialQuery,
    initialSkill,
    initialSubject,
    initialGrade,
    initialFeaturedOnly,
  ]);

  // Trigger debounced live search whenever client filters change.
  useEffect(() => {
    const currentKey = buildFilterKey({
      q: query,
      skill: selectedSkill,
      subject: selectedSubject,
      grade: selectedGrade,
      featuredOnly,
    });

    if (currentKey === lastServerKeyRef.current) {
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(async () => {
      setIsLoading(true);
      setErrorMessage(null);

      try {
        const params = new URLSearchParams();
        if (query.trim()) {
          params.set("q", query.trim());
        }
        if (selectedSkill) {
          params.set("skill", selectedSkill);
        }
        if (selectedSubject) {
          params.set("subject", selectedSubject);
        }
        if (selectedGrade) {
          params.set("grade", selectedGrade);
        }
        if (featuredOnly) {
          params.set("featured", "true");
        }

        const qs = params.toString();
        const response = await fetch(`/api/search${qs ? `?${qs}` : ""}`, {
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("Search request failed");
        }

        const data = (await response.json()) as {
          profiles?: PublicStudentProfile[];
          facets?: DirectoryFacets;
        };

        setProfiles(data.profiles ?? []);
        if (data.facets) {
          setFacets(data.facets);
        }
        lastServerKeyRef.current = currentKey;
      } catch (error) {
        if ((error as Error).name !== "AbortError") {
          setErrorMessage(
            "Unable to refresh search results. Please try again."
          );
        }
      } finally {
        if (!controller.signal.aborted) {
          setIsLoading(false);
        }
      }
    }, SEARCH_DEBOUNCE_MS);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query, selectedSkill, selectedSubject, selectedGrade, featuredOnly]);

  const hasActiveFilters = Boolean(
    query.trim() ||
      selectedSkill ||
      selectedSubject ||
      selectedGrade ||
      featuredOnly
  );

  const featuredCount = useMemo(
    () => profiles.filter((profile) => profile.isFeaturedResearcher).length,
    [profiles]
  );

  const quickSkills = useMemo(
    () => facets.skills.slice(0, MAX_QUICK_SKILLS),
    [facets.skills]
  );

  function resetAllFilters() {
    setQuery("");
    setSelectedSkill("");
    setSelectedSubject("");
    setSelectedGrade("");
    setFeaturedOnly(false);
    setErrorMessage(null);
  }

  return (
    <section id="directory" className="space-y-6">
      {/* Search & Filter Toolbar */}
      <div className="brand-card p-4 sm:p-5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          {/* Semantic search input */}
          <div className="relative flex-1">
            <Search
              aria-hidden="true"
              className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-spark"
            />
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder='Try: "students who did climate research"'
              aria-label="Search student profiles semantically"
              className="w-full rounded-xl border border-[#DDD5FA] bg-chalk/50 py-2.5 pl-10 pr-10 text-sm text-ink placeholder:text-ink/45 focus:border-spark focus:bg-white focus:outline-none focus:ring-2 focus:ring-spark/20"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery("")}
                aria-label="Clear search query"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-md p-1 text-ink/50 transition-colors hover:bg-lavender hover:text-spark"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {/* Structured dropdown filters */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3 lg:flex lg:items-center">
            <select
              value={selectedSkill}
              onChange={(event) => setSelectedSkill(event.target.value)}
              aria-label="Filter by skill"
              className="rounded-xl border border-[#E3DFF5] bg-white px-3 py-2.5 text-sm text-ink focus:border-spark focus:outline-none focus:ring-2 focus:ring-spark/20"
            >
              <option value="">All Skills</option>
              {facets.skills.map((skill) => (
                <option key={skill} value={skill}>
                  {skill}
                </option>
              ))}
            </select>

            <select
              value={selectedSubject}
              onChange={(event) => setSelectedSubject(event.target.value)}
              aria-label="Filter by subject"
              className="rounded-xl border border-[#E3DFF5] bg-white px-3 py-2.5 text-sm text-ink focus:border-spark focus:outline-none focus:ring-2 focus:ring-spark/20"
            >
              <option value="">All Subjects</option>
              {facets.subjects.map((subject) => (
                <option key={subject} value={subject}>
                  {subject}
                </option>
              ))}
            </select>

            <select
              value={selectedGrade}
              onChange={(event) => setSelectedGrade(event.target.value)}
              aria-label="Filter by grade"
              className="rounded-xl border border-[#E3DFF5] bg-white px-3 py-2.5 text-sm text-ink focus:border-spark focus:outline-none focus:ring-2 focus:ring-spark/20"
            >
              <option value="">All Grades</option>
              {facets.grades.map((grade) => (
                <option key={grade} value={grade}>
                  {grade}
                </option>
              ))}
            </select>
          </div>

          {/* Buildemics Researchers Only toggle */}
          <button
            type="button"
            role="switch"
            aria-checked={featuredOnly}
            onClick={() => setFeaturedOnly((prev) => !prev)}
            className={`inline-flex shrink-0 items-center justify-center gap-2 rounded-xl border px-3.5 py-2.5 text-sm font-semibold transition-all ${
              featuredOnly
                ? "border-spark bg-lavender text-deep shadow-sm"
                : "border-[#E3DFF5] bg-white text-ink/80 hover:border-spark/40 hover:text-spark"
            }`}
          >
            <Sparkles
              className={`h-4 w-4 ${
                featuredOnly ? "text-spark" : "text-ink/50"
              }`}
            />
            <span>Buildemics Researchers Only</span>
          </button>
        </div>

        {/* Quick skill pills */}
        {quickSkills.length > 0 && (
          <div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-[#E3DFF5]/70 pt-3">
            <span className="inline-flex items-center gap-1 text-xs font-medium text-ink/55">
              <Filter className="h-3.5 w-3.5 text-spark/70" />
              Popular skills:
            </span>
            {quickSkills.map((skill) => {
              const active =
                selectedSkill.toLowerCase() === skill.toLowerCase();
              return (
                <button
                  key={skill}
                  type="button"
                  onClick={() => setSelectedSkill(active ? "" : skill)}
                  className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "border-spark bg-spark text-white"
                      : "border-[#E3DFF5] bg-chalk/70 text-ink/80 hover:border-spark/40 hover:bg-lavender hover:text-deep"
                  }`}
                >
                  {skill}
                </button>
              );
            })}
          </div>
        )}
      </div>

      {/* Results summary row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5">
          <p className="text-sm font-medium text-ink">
            Showing{" "}
            <span className="font-bold text-deep">{profiles.length}</span>{" "}
            {profiles.length === 1 ? "student" : "students"}
          </p>
          {featuredCount > 0 && (
            <span className="inline-flex items-center gap-1 rounded-full border border-[#DDD5FA] bg-lavender px-2.5 py-0.5 text-xs font-semibold text-deep">
              <Sparkles className="h-3 w-3 text-spark" />
              {featuredCount} Buildemics{" "}
              {featuredCount === 1 ? "Researcher" : "Researchers"}
            </span>
          )}
          {isLoading && (
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-spark">
              <Loader2 className="h-3.5 w-3.5 animate-spin" />
              Searching...
            </span>
          )}
        </div>

        {hasActiveFilters && (
          <button
            type="button"
            onClick={resetAllFilters}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DFF5] bg-white px-3 py-1.5 text-xs font-semibold text-ink/80 transition-colors hover:border-spark/40 hover:text-spark"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset filters</span>
          </button>
        )}
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700"
        >
          {errorMessage}
        </div>
      )}

      {/* Card Grid or Empty State */}
      {profiles.length > 0 ? (
        <div
          className={`grid grid-cols-1 gap-5 transition-opacity duration-150 md:grid-cols-2 lg:grid-cols-3 ${
            isLoading ? "opacity-70" : "opacity-100"
          }`}
        >
          {profiles.map((profile) => (
            <ProfileCard key={profile.id} profile={profile} />
          ))}
        </div>
      ) : (
        <div className="brand-card flex flex-col items-center justify-center px-6 py-14 text-center">
          <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-lavender text-spark">
            <SearchX className="h-6 w-6" />
          </div>
          <h3 className="mt-4 text-base font-semibold text-ink">
            No matching student profiles found
          </h3>
          <p className="mt-1.5 max-w-md text-sm text-ink/65">
            Try broadening your semantic query, switching subjects, or clearing
            one of your active filters.
          </p>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={resetAllFilters}
              className="mt-5 inline-flex items-center gap-2 rounded-xl bg-spark px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-deep"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Reset all filters</span>
            </button>
          )}
        </div>
      )}
    </section>
  );
}
