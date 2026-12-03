import Link from "next/link";
import { ArrowRight, Sparkles } from "lucide-react";
import { Navbar } from "@/components/Navbar";
import { DirectoryClient } from "@/components/directory/DirectoryClient";
import { getSessionUser } from "@/lib/auth";
import { queryPublicProfiles } from "@/lib/search";
import { getAppBaseUrl, PublicStudentProfile } from "@/types/profile";

export const dynamic = "force-dynamic";

const QUICK_SEMANTIC_QUERIES = [
  "climate research",
  "machine learning",
  "bioinformatics",
  "robotics & hardware",
] as const;

interface HomePageProps {
  searchParams?: Promise<Record<string, string | string[] | undefined>>;
}

function readSingleParam(
  params: Record<string, string | string[] | undefined>,
  key: string
): string {
  const value = params[key];
  if (typeof value === "string") {
    return value;
  }
  return Array.isArray(value) && typeof value[0] === "string" ? value[0] : "";
}

function buildDirectoryJsonLd(
  profiles: PublicStudentProfile[],
  baseUrl: string
) {
  return {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Buildemics Student Public Directory",
    description:
      "An optional, consent-controlled directory where students can share research projects, skills, and work from their Buildemics journey.",
    url: `${baseUrl}/`,
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: profiles.length,
      itemListElement: profiles.map((profile, index) => ({
        "@type": "ListItem",
        position: index + 1,
        url: `${baseUrl}/students/${profile.slug}`,
        item: {
          "@type": "Person",
          name: profile.name,
          description: profile.headline,
          url: `${baseUrl}/students/${profile.slug}`,
          ...(profile.school
            ? {
                affiliation: {
                  "@type": "EducationalOrganization",
                  name: profile.school,
                },
              }
            : {}),
          ...(profile.skills.length > 0 ? { knowsAbout: profile.skills } : {}),
        },
      })),
    },
  };
}

/**
 * Server-rendered Buildemics Student Public Directory home page.
 * Queries only opted-in, published profiles and embeds CollectionPage JSON-LD.
 */
export default async function HomePage({ searchParams }: HomePageProps) {
  const resolvedParams = searchParams ? await searchParams : {};
  const q = readSingleParam(resolvedParams, "q");
  const skill = readSingleParam(resolvedParams, "skill");
  const subject = readSingleParam(resolvedParams, "subject");
  const grade = readSingleParam(resolvedParams, "grade");
  const featuredParam = readSingleParam(resolvedParams, "featured");
  const featuredOnly = featuredParam === "true" || featuredParam === "1";

  const [{ profiles, facets }, sessionUser] = await Promise.all([
    queryPublicProfiles({ q, skill, subject, grade, featuredOnly }),
    getSessionUser(),
  ]);

  const baseUrl = getAppBaseUrl();
  const jsonLd = buildDirectoryJsonLd(profiles, baseUrl);
  const serializedJsonLd = JSON.stringify(jsonLd).replace(/</g, "\\u003c");
  const researcherCount = profiles.filter((p) => p.isFeaturedResearcher).length;

  return (
    <div className="min-h-screen bg-chalk text-ink">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: serializedJsonLd }}
      />

      <Navbar user={sessionUser} />

      <main className="mx-auto max-w-7xl px-4 pb-16 pt-8 sm:px-6 lg:px-8">
        {/* Compact Hero Band on Chalk #F1F5F6 */}
        <section className="mb-8 rounded-3xl border border-[#E3DFF5] bg-white/80 px-6 py-7 shadow-sm sm:px-8 sm:py-9">
          <div className="flex flex-col gap-6 lg:flex-row lg:items-center lg:justify-between">
            <div className="max-w-2xl">
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex items-center gap-2 rounded-full border border-[#DDD5FA] bg-lavender px-3 py-1 text-xs font-semibold text-deep">
                  <span className="inline-flex h-4 w-4 items-center justify-center rounded-full brand-gradient text-white">
                    <Sparkles className="h-2.5 w-2.5" />
                  </span>
                  <span>Student work, shared by choice</span>
                </div>
                <span className="inline-flex items-center rounded-full border border-[#E3DFF5] bg-chalk/80 px-2.5 py-1 text-xs font-medium text-ink/70">
                  {profiles.length} public {profiles.length === 1 ? "profile" : "profiles"}
                  {researcherCount > 0 ? ` · ${researcherCount} Buildemics ${researcherCount === 1 ? "Researcher" : "Researchers"}` : ""}
                </span>
              </div>

              <h1 className="mt-3.5 text-3xl font-bold tracking-tight text-ink sm:text-4xl">
                Student Research &amp; Builder Directory
              </h1>

              <p className="mt-2.5 text-sm leading-relaxed text-ink/75 sm:text-base">
                An optional way for students to share the research, projects,
                and skills they choose from their Buildemics journey. Browse
                student-created profiles, including{" "}
                <span className="font-semibold text-deep">
                  Buildemics Researchers
                </span>
                {" "}recognized for mentored research.
              </p>

              {/* Quick semantic query chips */}
              <div className="mt-4 flex flex-wrap items-center gap-2">
                <span className="text-xs font-medium text-ink/55">
                  Try semantic search:
                </span>
                {QUICK_SEMANTIC_QUERIES.map((chip) => {
                  const isSelected =
                    q.trim().toLowerCase() === chip.toLowerCase();
                  return (
                    <Link
                      key={chip}
                      href={isSelected ? "/" : `/?q=${encodeURIComponent(chip)}`}
                      className={`rounded-full border px-3 py-1 text-xs font-medium transition-colors ${
                        isSelected
                          ? "border-spark bg-lavender text-deep"
                          : "border-[#E3DFF5] bg-chalk/70 text-ink/80 hover:border-spark/50 hover:bg-lavender hover:text-deep"
                      }`}
                    >
                      {chip}
                    </Link>
                  );
                })}
              </div>
            </div>

            <div className="flex shrink-0 flex-col items-start gap-2 sm:items-end">
              <Link
                href={sessionUser ? "/dashboard" : "/login"}
                className="brand-gradient inline-flex items-center gap-2 rounded-xl px-5 py-3 text-sm font-semibold text-white shadow-sm transition-opacity hover:opacity-95"
              >
                <span>
                  {sessionUser ? "Manage My Profile" : "Create an Optional Profile"}
                </span>
                <ArrowRight className="h-4 w-4" />
              </Link>
              <p className="text-[11px] text-ink/55">
                Opt-in only · Editable anytime ·{" "}
                <Link href="/llms.txt" className="underline hover:text-spark">
                  llms.txt
                </Link>
              </p>
            </div>
          </div>
        </section>

        <DirectoryClient
          initialProfiles={profiles}
          initialFacets={facets}
          initialQuery={q}
          initialSkill={skill}
          initialSubject={subject}
          initialGrade={grade}
          initialFeaturedOnly={featuredOnly}
        />
      </main>
    </div>
  );
}
