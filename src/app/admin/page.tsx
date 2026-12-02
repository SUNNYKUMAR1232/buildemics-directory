import type { Metadata } from "next";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import {
  ArrowLeft,
  Award,
  CheckCircle2,
  ExternalLink,
  GraduationCap,
  LayoutDashboard,
  Lock,
  LogIn,
  Save,
  Search,
  ShieldCheck,
  Sparkles,
  Users,
} from "lucide-react";
import { z } from "zod";
import { getSessionUser } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Admin Console",
  description:
    "Manage Buildemics Researcher verification badges and PhD-mentored research topics.",
};

const ToggleBadgeSchema = z.object({
  profileId: z.string().min(1),
  nextFeatured: z.enum(["true", "false"]),
});

const UpdateTopicSchema = z.object({
  profileId: z.string().min(1),
  researchMentorTopic: z.string().max(180),
});

interface AdminStudentRow {
  id: string;
  slug: string;
  name: string;
  email: string | null;
  school: string | null;
  grade: string | null;
  isPublic: boolean;
  isPublished: boolean;
  isFeaturedResearcher: boolean;
  researchMentorTopic: string | null;
  updatedAt: Date;
}

/**
 * Server Action that toggles a student's verified "Buildemics Researcher" badge.
 */
async function toggleResearcherBadgeAction(formData: FormData): Promise<void> {
  "use server";

  const session = await getSessionUser();
  if (!session || session.role !== "ADMIN") {
    return;
  }

  const parsed = ToggleBadgeSchema.safeParse({
    profileId: formData.get("profileId"),
    nextFeatured: formData.get("nextFeatured"),
  });
  if (!parsed.success) {
    return;
  }

  const updated = await prisma.studentProfile.update({
    where: { id: parsed.data.profileId },
    data: { isFeaturedResearcher: parsed.data.nextFeatured === "true" },
    select: { slug: true },
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath(`/researchers/${updated.slug}`);
}

/**
 * Server Action that updates a student's optional PhD-mentored research topic.
 */
async function updateMentorTopicAction(formData: FormData): Promise<void> {
  "use server";

  const session = await getSessionUser();
  if (!session || session.role !== "ADMIN") {
    return;
  }

  const rawTopic = formData.get("researchMentorTopic");
  const parsed = UpdateTopicSchema.safeParse({
    profileId: formData.get("profileId"),
    researchMentorTopic: typeof rawTopic === "string" ? rawTopic : "",
  });
  if (!parsed.success) {
    return;
  }

  const normalizedTopic = parsed.data.researchMentorTopic.trim() || null;
  const updated = await prisma.studentProfile.update({
    where: { id: parsed.data.profileId },
    data: { researchMentorTopic: normalizedTopic },
    select: { slug: true },
  });

  revalidatePath("/");
  revalidatePath("/admin");
  revalidatePath(`/researchers/${updated.slug}`);
}

function matchesSearchAndFilter(
  student: AdminStudentRow,
  query: string,
  filter: string
): boolean {
  if (filter === "featured" && !student.isFeaturedResearcher) {
    return false;
  }
  if (filter === "standard" && student.isFeaturedResearcher) {
    return false;
  }
  if (!query) {
    return true;
  }

  const haystack = [
    student.name,
    student.email ?? "",
    student.school ?? "",
    student.grade ?? "",
    student.researchMentorTopic ?? "",
    student.slug,
  ]
    .join(" ")
    .toLowerCase();

  return haystack.includes(query);
}

function AdminHeader({ adminEmail }: { adminEmail?: string }) {
  return (
    <header className="border-b border-[#E3DFF5] bg-white">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-4 px-4 py-4 sm:px-6">
        <div className="flex items-center gap-3">
          <Link
            href="/"
            className="flex h-10 w-10 items-center justify-center rounded-xl brand-gradient text-white shadow-sm"
            aria-label="Buildemics Directory Home"
          >
            <ShieldCheck className="h-5 w-5" />
          </Link>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-base font-bold tracking-tight text-ink">
                Buildemics
              </span>
              <span className="rounded-full bg-lavender px-2.5 py-0.5 text-xs font-semibold text-spark">
                Admin Console
              </span>
            </div>
            <p className="text-xs text-ink/65">
              Verify Buildemics Researchers &amp; PhD-mentored topics
            </p>
          </div>
        </div>

        <nav className="flex flex-wrap items-center gap-2.5">
          {adminEmail ? (
            <span className="hidden rounded-lg bg-chalk px-3 py-1.5 text-xs font-medium text-ink/75 sm:inline-flex">
              Signed in as {adminEmail}
            </span>
          ) : null}
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5FA] bg-white px-3.5 py-2 text-sm font-medium text-ink transition hover:border-spark hover:text-spark"
          >
            <ArrowLeft className="h-4 w-4" />
            Directory
          </Link>
          <Link
            href="/dashboard"
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5FA] bg-lavender px-3.5 py-2 text-sm font-medium text-deep transition hover:border-spark"
          >
            <LayoutDashboard className="h-4 w-4" />
            Dashboard
          </Link>
        </nav>
      </div>
    </header>
  );
}

function AccessPrompt({
  signedInEmail,
  signedInRole,
}: {
  signedInEmail?: string;
  signedInRole?: string;
}) {
  const isWrongRole = Boolean(signedInEmail);

  return (
    <div className="min-h-screen bg-chalk">
      <AdminHeader />
      <main className="mx-auto flex max-w-xl px-4 py-16 sm:px-6">
        <div className="brand-card w-full p-8 text-center">
          <div className="mx-auto mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-lavender text-spark">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="text-2xl font-bold tracking-tight text-ink">
            {isWrongRole ? "Administrator Access Required" : "Sign In as Admin"}
          </h1>
          <p className="mt-3 text-sm leading-relaxed text-ink/70">
            {isWrongRole ? (
              <>
                You are currently signed in as{" "}
                <span className="font-semibold text-ink">{signedInEmail}</span> (
                {signedInRole}). Only Buildemics administrator accounts can
                grant or revoke{" "}
                <span className="font-semibold text-spark">
                  Buildemics Researcher
                </span>{" "}
                badges.
              </>
            ) : (
              <>
                Sign in with an administrator account to toggle verified{" "}
                <span className="font-semibold text-spark">
                  Buildemics Researcher
                </span>{" "}
                badges and manage PhD-mentored research topics.
              </>
            )}
          </p>

          <div className="mt-7 flex flex-col items-center justify-center gap-3 sm:flex-row">
            <Link
              href="/login"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl bg-spark px-5 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-deep sm:w-auto"
            >
              <LogIn className="h-4 w-4" />
              {isWrongRole ? "Switch to Admin Account" : "Go to Login"}
            </Link>
            <Link
              href="/dashboard"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#DDD5FA] bg-lavender px-5 py-2.5 text-sm font-semibold text-deep transition hover:border-spark sm:w-auto"
            >
              <LayoutDashboard className="h-4 w-4" />
              Student Dashboard
            </Link>
            <Link
              href="/"
              className="inline-flex w-full items-center justify-center gap-2 rounded-xl border border-[#E3DFF5] bg-white px-5 py-2.5 text-sm font-medium text-ink transition hover:border-spark sm:w-auto"
            >
              <ArrowLeft className="h-4 w-4" />
              Public Directory
            </Link>
          </div>
        </div>
      </main>
    </div>
  );
}

/**
 * Buildemics Admin Console (/admin) for managing verified Buildemics Researcher
 * badges and PhD-mentored research topics.
 */
export default async function AdminPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; filter?: string }>;
}) {
  const session = await getSessionUser();
  if (!session || session.role !== "ADMIN") {
    return (
      <AccessPrompt
        signedInEmail={session?.email}
        signedInRole={session?.role}
      />
    );
  }

  const resolvedParams = await searchParams;
  const query = (resolvedParams.q ?? "").trim();
  const normalizedQuery = query.toLowerCase();
  const activeFilter =
    resolvedParams.filter === "featured" || resolvedParams.filter === "standard"
      ? resolvedParams.filter
      : "all";

  const students = await prisma.studentProfile.findMany({
    select: {
      id: true,
      slug: true,
      name: true,
      email: true,
      school: true,
      grade: true,
      isPublic: true,
      isPublished: true,
      isFeaturedResearcher: true,
      researchMentorTopic: true,
      updatedAt: true,
    },
    orderBy: [{ isFeaturedResearcher: "desc" }, { updatedAt: "desc" }],
  });

  const featuredCount = students.filter((s) => s.isFeaturedResearcher).length;
  const publishedCount = students.filter((s) => s.isPublic && s.isPublished).length;
  const filteredStudents = students.filter((student) =>
    matchesSearchAndFilter(student, normalizedQuery, activeFilter)
  );

  return (
    <div className="min-h-screen bg-chalk text-ink">
      <AdminHeader adminEmail={session.email} />

      <main className="mx-auto max-w-6xl space-y-6 px-4 py-8 sm:px-6">
        <section className="grid gap-4 sm:grid-cols-3">
          <div className="brand-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink/55">
                Total Students
              </span>
              <Users className="h-4 w-4 text-spark" />
            </div>
            <p className="mt-2 text-3xl font-bold text-ink">{students.length}</p>
            <p className="mt-1 text-xs text-ink/60">
              Registered student profiles in directory
            </p>
          </div>

          <div className="brand-card-lavender p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-deep/75">
                Buildemics Researchers
              </span>
              <Award className="h-4 w-4 text-spark" />
            </div>
            <p className="mt-2 text-3xl font-bold text-deep">{featuredCount}</p>
            <p className="mt-1 text-xs text-deep/75">
              Verified PhD-mentored researcher badge active
            </p>
          </div>

          <div className="brand-card p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wider text-ink/55">
                Public &amp; Published
              </span>
              <CheckCircle2 className="h-4 w-4 text-emerald-600" />
            </div>
            <p className="mt-2 text-3xl font-bold text-ink">{publishedCount}</p>
            <p className="mt-1 text-xs text-ink/60">
              Visible on public directory &amp; llms.txt
            </p>
          </div>
        </section>

        <section className="brand-card p-5">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            <form method="GET" action="/admin" className="flex flex-1 gap-2">
              {activeFilter !== "all" ? (
                <input type="hidden" name="filter" value={activeFilter} />
              ) : null}
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/45" />
                <input
                  type="search"
                  name="q"
                  defaultValue={query}
                  placeholder="Search by student name, school, email, or research topic..."
                  className="w-full rounded-xl border border-[#DDD5FA] bg-chalk/60 py-2.5 pl-10 pr-4 text-sm text-ink placeholder:text-ink/45 focus:border-spark focus:bg-white focus:outline-none"
                />
              </div>
              <button
                type="submit"
                className="rounded-xl bg-spark px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-deep"
              >
                Filter
              </button>
            </form>

            <div className="flex flex-wrap items-center gap-2">
              {[
                { key: "all", label: `All (${students.length})` },
                { key: "featured", label: `Researchers (${featuredCount})` },
                {
                  key: "standard",
                  label: `Builders (${students.length - featuredCount})`,
                },
              ].map((tab) => {
                const isActive = activeFilter === tab.key;
                const params = new URLSearchParams();
                if (query) params.set("q", query);
                if (tab.key !== "all") params.set("filter", tab.key);
                const href = params.toString()
                  ? `/admin?${params.toString()}`
                  : "/admin";

                return (
                  <Link
                    key={tab.key}
                    href={href}
                    className={
                      isActive
                        ? "rounded-xl bg-spark px-3.5 py-2 text-xs font-semibold text-white shadow-sm"
                        : "rounded-xl border border-[#E3DFF5] bg-white px-3.5 py-2 text-xs font-medium text-ink/75 transition hover:border-spark hover:text-spark"
                    }
                  >
                    {tab.label}
                  </Link>
                );
              })}
            </div>
          </div>
        </section>

        <section className="space-y-4">
          {filteredStudents.length === 0 ? (
            <div className="brand-card p-10 text-center">
              <p className="text-base font-semibold text-ink">
                No matching student profiles found
              </p>
              <p className="mt-1 text-sm text-ink/65">
                Try clearing your search query or switching filter tabs.
              </p>
            </div>
          ) : (
            filteredStudents.map((student) => {
              const isPubliclyVisible = student.isPublic && student.isPublished;

              return (
                <article
                  key={student.id}
                  className={
                    student.isFeaturedResearcher
                      ? "rounded-2xl border border-[#C9B7F5] bg-white p-5 shadow-sm"
                      : "brand-card p-5"
                  }
                >
                  <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                    <div className="space-y-1.5">
                      <div className="flex flex-wrap items-center gap-2.5">
                        <h2 className="text-lg font-bold text-ink">
                          {student.name}
                        </h2>

                        {student.isFeaturedResearcher ? (
                          <span className="inline-flex items-center gap-1 rounded-full bg-lavender px-3 py-1 text-xs font-semibold text-spark">
                            <Sparkles className="h-3.5 w-3.5" />
                            Buildemics Researcher
                          </span>
                        ) : (
                          <span className="inline-flex items-center rounded-full bg-chalk px-3 py-1 text-xs font-medium text-ink/70">
                            Student Builder
                          </span>
                        )}

                        <span
                          className={
                            isPubliclyVisible
                              ? "rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-700"
                              : "rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium text-amber-700"
                          }
                        >
                          {isPubliclyVisible ? "Published" : "Draft / Private"}
                        </span>
                      </div>

                      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink/65">
                        {student.school ? (
                          <span className="inline-flex items-center gap-1">
                            <GraduationCap className="h-3.5 w-3.5 text-spark/70" />
                            {student.school}
                          </span>
                        ) : null}
                        {student.grade ? <span>{student.grade}</span> : null}
                        {student.email ? <span>{student.email}</span> : null}
                        {isPubliclyVisible ? (
                          <Link
                            href={`/researchers/${student.slug}`}
                            className="inline-flex items-center gap-1 font-medium text-spark hover:text-deep hover:underline"
                          >
                            View profile
                            <ExternalLink className="h-3 w-3" />
                          </Link>
                        ) : null}
                      </div>
                    </div>

                    <form action={toggleResearcherBadgeAction}>
                      <input type="hidden" name="profileId" value={student.id} />
                      <input
                        type="hidden"
                        name="nextFeatured"
                        value={student.isFeaturedResearcher ? "false" : "true"}
                      />
                      <button
                        type="submit"
                        className={
                          student.isFeaturedResearcher
                            ? "inline-flex items-center gap-2 rounded-xl border border-[#DDD5FA] bg-lavender px-4 py-2 text-xs font-semibold text-deep transition hover:border-rose-300 hover:bg-rose-50 hover:text-rose-700"
                            : "inline-flex items-center gap-2 rounded-xl bg-spark px-4 py-2 text-xs font-semibold text-white shadow-sm transition hover:bg-deep"
                        }
                      >
                        <Award className="h-4 w-4" />
                        {student.isFeaturedResearcher
                          ? "Revoke Researcher Badge"
                          : "Grant Buildemics Researcher Badge"}
                      </button>
                    </form>
                  </div>

                  <form
                    action={updateMentorTopicAction}
                    className="mt-4 flex flex-col gap-2 border-t border-[#F0ECFB] pt-4 sm:flex-row sm:items-center"
                  >
                    <input type="hidden" name="profileId" value={student.id} />
                    <label
                      htmlFor={`topic-${student.id}`}
                      className="text-xs font-semibold text-ink/75 sm:w-44 sm:shrink-0"
                    >
                      PhD-Mentored Topic
                    </label>
                    <input
                      id={`topic-${student.id}`}
                      type="text"
                      name="researchMentorTopic"
                      maxLength={180}
                      defaultValue={student.researchMentorTopic ?? ""}
                      placeholder="e.g., PhD-Mentored Climate Modeling with PINNs (optional)"
                      className="w-full rounded-xl border border-[#DDD5FA] bg-chalk/50 px-3.5 py-2 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:bg-white focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="inline-flex shrink-0 items-center justify-center gap-1.5 rounded-xl border border-[#DDD5FA] bg-white px-4 py-2 text-xs font-semibold text-spark transition hover:border-spark hover:bg-lavender"
                    >
                      <Save className="h-3.5 w-3.5" />
                      Save Topic
                    </button>
                  </form>
                </article>
              );
            })
          )}
        </section>
      </main>
    </div>
  );
}
