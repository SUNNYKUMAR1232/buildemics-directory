import Link from "next/link";
import { ArrowRight, BookOpen, GraduationCap, Sparkles } from "lucide-react";
import type { ProjectItem, PublicStudentProfile } from "@/types/profile";

export interface ProfileCardProps {
  profile: PublicStudentProfile;
}

const MAX_VISIBLE_SKILLS = 4;

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "BS";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

function pickTopProject(projects: ProjectItem[]): ProjectItem | null {
  if (projects.length === 0) {
    return null;
  }
  return projects.find((project) => project.isBuildemicsResearch) ?? projects[0];
}

/**
 * Crisp student directory card inspired by zynd.ai, highlighting verified
 * Buildemics Researchers with Lavender accents and Spark/Deep badges.
 */
export function ProfileCard({ profile }: ProfileCardProps) {
  const isFeatured = profile.isFeaturedResearcher;
  const topProject = pickTopProject(profile.projects);
  const visibleSkills = profile.skills.slice(0, MAX_VISIBLE_SKILLS);
  const extraSkillCount = Math.max(
    0,
    profile.skills.length - MAX_VISIBLE_SKILLS
  );
  const schoolAndGrade = [profile.school, profile.grade]
    .filter((item): item is string => Boolean(item && item.trim()))
    .join(" · ");

  return (
    <article
      className={`brand-card group flex h-full flex-col overflow-hidden hover:border-spark/40 hover:shadow-md ${
        isFeatured ? "ring-1 ring-[#DDD5FA]" : ""
      }`}
    >
      {isFeatured && (
        <div className="flex items-center justify-between gap-2 border-b border-[#DDD5FA] bg-lavender px-5 py-2.5">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-gradient-to-r from-[#5C1FD0] to-[#2F1AA3] px-2.5 py-1 text-[11px] font-semibold tracking-wide text-white shadow-sm">
            <Sparkles className="h-3 w-3" />
            Buildemics Researcher
          </span>
          {profile.researchMentorTopic && (
            <span className="truncate text-[11px] font-medium text-deep/80">
              {profile.researchMentorTopic}
            </span>
          )}
        </div>
      )}

      <div className="flex flex-1 flex-col p-5">
        {/* Identity row */}
        <div className="flex items-start gap-3.5">
          <div
            aria-hidden="true"
            className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl text-sm font-bold tracking-tight ${
              isFeatured
                ? "bg-gradient-to-br from-[#5C1FD0] to-[#2F1AA3] text-white"
                : "border border-[#E3DFF5] bg-chalk text-deep"
            }`}
          >
            {getInitials(profile.name)}
          </div>

          <div className="min-w-0 flex-1">
            <div className="flex items-center justify-between gap-2">
              <h2 className="truncate text-base font-semibold text-ink transition-colors group-hover:text-spark">
                <Link
                  href={`/students/${profile.slug}`}
                  className="focus:outline-none"
                >
                  {profile.name}
                </Link>
              </h2>
            </div>

            {schoolAndGrade && (
              <p className="mt-0.5 flex items-center gap-1.5 truncate text-xs font-medium text-ink/60">
                <GraduationCap className="h-3.5 w-3.5 shrink-0 text-spark/80" />
                <span className="truncate">{schoolAndGrade}</span>
              </p>
            )}
          </div>
        </div>

        {/* Headline */}
        <p className="mt-3 line-clamp-2 text-sm leading-relaxed text-ink/80">
          {profile.headline}
        </p>

        {/* Top research / project preview */}
        {topProject && (
          <div
            className={`mt-4 rounded-xl border px-3.5 py-2.5 ${
              isFeatured
                ? "border-[#DDD5FA] bg-lavender/65"
                : "border-[#E3DFF5]/80 bg-chalk/70"
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold uppercase tracking-wider text-deep/80">
                <BookOpen className="h-3 w-3 text-spark" />
                {topProject.isBuildemicsResearch
                  ? "Featured Research"
                  : "Top Project"}
              </span>
              {topProject.subject && (
                <span className="truncate text-[11px] font-medium text-ink/55">
                  {topProject.subject}
                </span>
              )}
            </div>
            <p className="mt-1 line-clamp-1 text-xs font-semibold text-ink">
              {topProject.title}
            </p>
          </div>
        )}

        {/* Skills */}
        {visibleSkills.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-1.5">
            {visibleSkills.map((skill) => (
              <span
                key={skill}
                className={`rounded-lg border px-2.5 py-1 text-xs font-medium ${
                  isFeatured
                    ? "border-[#DDD5FA] bg-lavender text-deep"
                    : "border-[#E3DFF5] bg-chalk/80 text-ink/80"
                }`}
              >
                {skill}
              </span>
            ))}
            {extraSkillCount > 0 && (
              <span className="rounded-lg border border-[#E3DFF5] bg-white px-2 py-1 text-xs font-semibold text-spark">
                +{extraSkillCount}
              </span>
            )}
          </div>
        )}

        {/* Footer CTA */}
        <div className="mt-auto flex items-center justify-between border-t border-[#E3DFF5]/80 pt-4 text-xs">
          <span className="truncate text-ink/55">
            {profile.subjects.slice(0, 2).join(" · ") ||
              `${profile.projects.length} ${
                profile.projects.length === 1 ? "project" : "projects"
              }`}
          </span>

          <Link
            href={`/students/${profile.slug}`}
            className="inline-flex shrink-0 items-center gap-1 font-semibold text-spark transition-colors hover:text-deep"
          >
            <span>View Profile</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform duration-200 group-hover:translate-x-0.5" />
          </Link>
        </div>
      </div>
    </article>
  );
}
