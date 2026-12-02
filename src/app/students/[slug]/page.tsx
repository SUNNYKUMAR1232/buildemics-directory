import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  Award,
  BookOpen,
  Code2,
  ExternalLink,
  FileText,
  GraduationCap,
  Link2,
  Mail,
  School,
  Sparkles,
} from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { ShareButton } from "@/components/profile/ShareButton";
import { buildPersonJsonLd, getPublicProfileBySlug } from "@/lib/aeo";
import { getSessionUser } from "@/lib/auth";
import { getAppBaseUrl } from "@/types/profile";

export const dynamic = "force-dynamic";

interface StudentProfilePageProps {
  params: Promise<{ slug: string }>;
}

function truncateDescription(text: string, maxLength = 160): string {
  const normalized = text.replace(/\s+/g, " ").trim();
  if (normalized.length <= maxLength) {
    return normalized;
  }
  return `${normalized.slice(0, maxLength - 1).trimEnd()}…`;
}

function getSafeHttpUrl(rawUrl: string | null | undefined): string | null {
  if (!rawUrl) {
    return null;
  }
  const trimmed = rawUrl.trim();
  return /^https?:\/\//i.test(trimmed) ? trimmed : null;
}

function getInitials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) {
    return "B";
  }
  if (parts.length === 1) {
    return parts[0].slice(0, 2).toUpperCase();
  }
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase();
}

/**
 * Generates SEO, Open Graph, canonical, and Markdown-alternate metadata
 * for an individual consented student profile page.
 */
export async function generateMetadata({
  params,
}: StudentProfilePageProps): Promise<Metadata> {
  const { slug } = await params;
  const profile = await getPublicProfileBySlug(slug);

  if (!profile) {
    return {
      title: "Student Profile Not Found",
      robots: { index: false, follow: false },
    };
  }

  const baseUrl = getAppBaseUrl();
  const profileUrl = `${baseUrl}/students/${profile.slug}`;
  const markdownUrl = `${profileUrl}/md`;
  const title = profile.headline.trim()
    ? `${profile.name} — ${profile.headline.trim()}`
    : profile.name;
  const description = truncateDescription(
    profile.bio.trim() ||
      profile.headline.trim() ||
      `${profile.name}'s student research and project portfolio on Buildemics.`
  );

  return {
    title,
    description,
    alternates: {
      canonical: profileUrl,
      types: {
        "text/markdown": markdownUrl,
      },
    },
    openGraph: {
      title: `${profile.name} | Buildemics Student Directory`,
      description,
      url: profileUrl,
      type: "profile",
      images: [
        {
          url: `${profileUrl}/opengraph-image`,
          width: 1200,
          height: 630,
          alt: `${profile.name} — Buildemics Student Profile`,
        },
      ],
    },
    twitter: {
      card: "summary_large_image",
      title: `${profile.name} | Buildemics Student Directory`,
      description,
      images: [`${profileUrl}/opengraph-image`],
    },
  };
}

/**
 * Server-rendered public student portfolio page with semantic HTML,
 * schema.org/Person JSON-LD, privacy-filtered fields, and LLM discovery links.
 */
export default async function StudentProfilePage({
  params,
}: StudentProfilePageProps) {
  const { slug } = await params;
  const [profile, sessionUser] = await Promise.all([
    getPublicProfileBySlug(slug),
    getSessionUser(),
  ]);

  if (!profile) {
    notFound();
  }

  const baseUrl = getAppBaseUrl();
  const profileUrl = `${baseUrl}/students/${profile.slug}`;
  const markdownPath = `/students/${profile.slug}/md`;
  const jsonLd = buildPersonJsonLd(profile, baseUrl);
  const safeJsonLd = JSON.stringify(jsonLd).replace(/</g, "\\u003c");

  const hasSchool = Boolean(profile.school && profile.school.trim());
  const hasGrade = Boolean(profile.grade && profile.grade.trim());
  const hasEmail = Boolean(profile.email && profile.email.trim());
  const hasMentorTopic = Boolean(
    profile.researchMentorTopic && profile.researchMentorTopic.trim()
  );

  return (
    <>
      <Navbar user={sessionUser} />

      <main className="min-h-[calc(100vh-4rem)] bg-chalk py-8 sm:py-12">
        <article className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
          <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
            <Link
              href="/"
              className="inline-flex items-center gap-2 rounded-xl border border-[#E3DFF5] bg-white px-3.5 py-2 text-sm font-medium text-ink shadow-sm transition-colors hover:border-spark/40 hover:text-spark"
            >
              <ArrowLeft className="h-4 w-4 text-spark" />
              <span>Back to Directory</span>
            </Link>

            <Link
              href={markdownPath}
              className="inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-xs font-medium text-ink/65 transition-colors hover:bg-white hover:text-spark"
            >
              <FileText className="h-3.5 w-3.5 text-spark/80" />
              <span>View Markdown for LLMs</span>
            </Link>
          </div>

          {/* Profile Hero Card */}
          <header className="brand-card overflow-hidden">
            <div
              aria-hidden="true"
              className="h-2 w-full bg-gradient-to-r from-[#BA8CEE] via-[#5C1FD0] to-[#2F1AA3]"
            />
            <div className="p-6 sm:p-8">
              <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
                <div className="flex items-start gap-4 sm:gap-5">
                  <div
                    aria-hidden="true"
                    className="flex h-16 w-16 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#5C1FD0] to-[#2F1AA3] text-xl font-bold tracking-tight text-white shadow-sm sm:h-20 sm:w-20 sm:text-2xl"
                  >
                    {getInitials(profile.name)}
                  </div>

                  <div className="min-w-0">
                    {profile.isFeaturedResearcher && (
                      <div className="mb-2 inline-flex items-center gap-1.5 rounded-full border border-[#D4C5FA] bg-lavender px-3 py-1 text-xs font-semibold text-deep">
                        <Award className="h-3.5 w-3.5 text-spark" />
                        <span>Buildemics Researcher</span>
                      </div>
                    )}

                    <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
                      {profile.name}
                    </h1>

                    {profile.headline.trim() && (
                      <p className="mt-1.5 text-base font-medium leading-relaxed text-ink/80 sm:text-lg">
                        {profile.headline}
                      </p>
                    )}

                    {(hasSchool || hasGrade || hasEmail) && (
                      <dl className="mt-4 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-ink/75">
                        {hasSchool && (
                          <div className="flex items-center gap-1.5">
                            <dt className="sr-only">School</dt>
                            <School className="h-4 w-4 shrink-0 text-spark" />
                            <dd>{profile.school}</dd>
                          </div>
                        )}
                        {hasGrade && (
                          <div className="flex items-center gap-1.5">
                            <dt className="sr-only">Grade</dt>
                            <GraduationCap className="h-4 w-4 shrink-0 text-spark" />
                            <dd>{profile.grade}</dd>
                          </div>
                        )}
                        {hasEmail && (
                          <div className="flex items-center gap-1.5">
                            <dt className="sr-only">Email</dt>
                            <Mail className="h-4 w-4 shrink-0 text-spark" />
                            <dd>
                              <a
                                href={`mailto:${profile.email}`}
                                className="font-medium text-deep underline decoration-lilac/60 underline-offset-2 hover:text-spark"
                              >
                                {profile.email}
                              </a>
                            </dd>
                          </div>
                        )}
                      </dl>
                    )}
                  </div>
                </div>

                <div className="flex shrink-0 items-center gap-2 sm:pt-1">
                  <ShareButton
                    url={profileUrl}
                    title={`${profile.name} | Buildemics Student Directory`}
                    text={profile.headline || `Explore ${profile.name}'s student research and projects on Buildemics.`}
                  />
                </div>
              </div>

              {profile.isFeaturedResearcher && hasMentorTopic && (
                <div className="brand-card-lavender mt-6 flex items-start gap-3 p-4">
                  <Sparkles className="mt-0.5 h-5 w-5 shrink-0 text-spark" />
                  <div>
                    <p className="text-xs font-semibold uppercase tracking-wider text-deep/80">
                      Buildemics Mentored Research Focus
                    </p>
                    <p className="mt-1 text-sm font-semibold text-ink sm:text-base">
                      {profile.researchMentorTopic}
                    </p>
                  </div>
                </div>
              )}
            </div>
          </header>

          <div className="mt-6 space-y-6">
            {/* Bio Section */}
            {profile.bio.trim() && (
              <section aria-labelledby="about-heading" className="brand-card p-6 sm:p-8">
                <h2
                  id="about-heading"
                  className="text-lg font-bold tracking-tight text-ink"
                >
                  About
                </h2>
                <p className="mt-3 whitespace-pre-line text-sm leading-7 text-ink/85 sm:text-base">
                  {profile.bio}
                </p>
              </section>
            )}

            {/* Skills & Academic Subjects */}
            {(profile.skills.length > 0 || profile.subjects.length > 0) && (
              <section
                aria-labelledby="expertise-heading"
                className="brand-card p-6 sm:p-8"
              >
                <h2 id="expertise-heading" className="sr-only">
                  Skills and Academic Subjects
                </h2>
                <div className="grid gap-6 md:grid-cols-2">
                  {profile.skills.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2">
                        <Code2 className="h-4 w-4 text-spark" />
                        <h3 className="text-sm font-bold uppercase tracking-wider text-ink/80">
                          Technical Skills
                        </h3>
                      </div>
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {profile.skills.map((skill) => (
                          <li
                            key={skill}
                            className="rounded-xl border border-[#DDD5FA] bg-lavender px-3 py-1.5 text-xs font-semibold text-deep"
                          >
                            {skill}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}

                  {profile.subjects.length > 0 && (
                    <div>
                      <div className="flex items-center gap-2">
                        <BookOpen className="h-4 w-4 text-spark" />
                        <h3 className="text-sm font-bold uppercase tracking-wider text-ink/80">
                          Academic Subjects
                        </h3>
                      </div>
                      <ul className="mt-3 flex flex-wrap gap-2">
                        {profile.subjects.map((subject) => (
                          <li
                            key={subject}
                            className="rounded-xl border border-[#E3DFF5] bg-chalk px-3 py-1.5 text-xs font-semibold text-ink/85"
                          >
                            {subject}
                          </li>
                        ))}
                      </ul>
                    </div>
                  )}
                </div>
              </section>
            )}

            {/* Research & Projects */}
            {profile.projects.length > 0 && (
              <section aria-labelledby="projects-heading" className="space-y-4">
                <div className="flex items-center justify-between px-1">
                  <h2
                    id="projects-heading"
                    className="text-xl font-bold tracking-tight text-ink"
                  >
                    Research &amp; Projects
                  </h2>
                  <span className="text-xs font-semibold text-ink/60">
                    {profile.projects.length}{" "}
                    {profile.projects.length === 1 ? "project" : "projects"}
                  </span>
                </div>

                <div className="grid gap-4">
                  {profile.projects.map((project, index) => {
                    const projectUrl = getSafeHttpUrl(project.url);

                    return (
                      <div
                        key={`${project.title}-${index}`}
                        className={
                          project.isBuildemicsResearch
                            ? "brand-card-lavender p-6"
                            : "brand-card p-6"
                        }
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-ink sm:text-lg">
                                {project.title}
                              </h3>
                              {project.isBuildemicsResearch && (
                                <span className="inline-flex items-center gap-1 rounded-full bg-spark px-2.5 py-0.5 text-[11px] font-semibold text-white">
                                  <Sparkles className="h-3 w-3" />
                                  Buildemics Research
                                </span>
                              )}
                            </div>

                            {(project.role || project.subject) && (
                              <p className="mt-1 text-xs font-medium text-deep/85">
                                {[project.role, project.subject]
                                  .filter((val): val is string => Boolean(val && val.trim()))
                                  .join(" · ")}
                              </p>
                            )}
                          </div>

                          {projectUrl && (
                            <a
                              href={projectUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5FA] bg-white px-3 py-1.5 text-xs font-semibold text-deep shadow-sm transition-colors hover:border-spark hover:text-spark"
                            >
                              <span>View Project</span>
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>

                        <p className="mt-3 text-sm leading-relaxed text-ink/85">
                          {project.summary}
                        </p>

                        {project.tags.length > 0 && (
                          <ul className="mt-4 flex flex-wrap gap-1.5">
                            {project.tags.map((tag) => (
                              <li
                                key={tag}
                                className="rounded-lg border border-[#E3DFF5] bg-white px-2.5 py-1 text-[11px] font-medium text-ink/75"
                              >
                                {tag}
                              </li>
                            ))}
                          </ul>
                        )}
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {/* External Links */}
            {profile.links.length > 0 && (
              <section aria-labelledby="links-heading" className="brand-card p-6 sm:p-8">
                <div className="flex items-center gap-2">
                  <Link2 className="h-4 w-4 text-spark" />
                  <h2
                    id="links-heading"
                    className="text-lg font-bold tracking-tight text-ink"
                  >
                    Links
                  </h2>
                </div>
                <ul className="mt-4 flex flex-wrap gap-3">
                  {profile.links.map((link) => {
                    const safeHref = getSafeHttpUrl(link.url);
                    if (!safeHref) {
                      return null;
                    }
                    return (
                      <li key={`${link.label}-${safeHref}`}>
                        <a
                          href={safeHref}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex items-center gap-2 rounded-xl border border-[#DDD5FA] bg-lavender/70 px-4 py-2 text-sm font-semibold text-deep transition-colors hover:border-spark hover:bg-lavender hover:text-spark"
                        >
                          <span>{link.label}</span>
                          <ExternalLink className="h-3.5 w-3.5" />
                        </a>
                      </li>
                    );
                  })}
                </ul>
              </section>
            )}
          </div>

          <footer className="mt-8 flex flex-wrap items-center justify-between gap-3 border-t border-[#E3DFF5] pt-6 text-xs text-ink/60">
            <p>
              Published on the{" "}
              <Link href="/" className="font-semibold text-deep hover:text-spark">
                Buildemics Student Public Directory
              </Link>
              .
            </p>
            <Link
              href={markdownPath}
              className="inline-flex items-center gap-1.5 font-medium text-ink/65 hover:text-spark"
            >
              <FileText className="h-3.5 w-3.5" />
              <span>Machine-readable Markdown (/md)</span>
            </Link>
          </footer>
        </article>
      </main>

      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: safeJsonLd }}
      />
    </>
  );
}
