import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import {
  Compass,
  LayoutDashboard,
  LogOut,
  ShieldCheck,
  User as UserIcon,
} from "lucide-react";
import { z } from "zod";
import {
  ProfileStudioClient,
  type StudioArtifact,
  type StudioProfile,
} from "@/components/editor/ProfileStudioClient";
import {
  clearSessionCookie,
  getSessionUser,
  type SessionUser,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import {
  PrivacySettingsSchema,
  ProfileLinkSchema,
  ProjectItemSchema,
  slugifyName,
} from "@/types/profile";

export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: "Profile Studio",
  description:
    "Manage your Buildemics Student Directory profile, uploads, AI card builder, and privacy controls.",
};

async function generateUniqueSlug(name: string): Promise<string> {
  const baseSlug = slugifyName(name);
  const existing = await prisma.studentProfile.findUnique({
    where: { slug: baseSlug },
    select: { id: true },
  });

  if (!existing) {
    return baseSlug;
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const suffix = Math.random().toString(36).slice(2, 7);
    const candidate = `${baseSlug}-${suffix}`;
    const collision = await prisma.studentProfile.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!collision) {
      return candidate;
    }
  }

  return `${baseSlug}-${Date.now().toString(36)}`;
}

async function getOrCreateDashboardData(user: SessionUser): Promise<{
  profile: StudioProfile;
  artifacts: StudioArtifact[];
}> {
  let record = await prisma.studentProfile.findUnique({
    where: { userId: user.userId },
    include: {
      artifacts: {
        orderBy: { createdAt: "desc" },
      },
    },
  });

  if (!record) {
    const slug = await generateUniqueSlug(user.name);
    record = await prisma.studentProfile.create({
      data: {
        userId: user.userId,
        slug,
        name: user.name,
        email: user.email,
        privacySettings: {
          hideSchool: false,
          hideEmail: true,
          hideGrade: false,
        },
        isPublic: false,
        isPublished: false,
      },
      include: {
        artifacts: {
          orderBy: { createdAt: "desc" },
        },
      },
    });
  }

  const parsedPrivacy = PrivacySettingsSchema.safeParse(record.privacySettings);
  const parsedProjects = z.array(ProjectItemSchema).safeParse(record.projects);
  const parsedLinks = z.array(ProfileLinkSchema).safeParse(record.links);

  const profile: StudioProfile = {
    id: record.id,
    slug: record.slug,
    name: record.name,
    email: record.email,
    school: record.school,
    grade: record.grade,
    headline: record.headline,
    bio: record.bio,
    skills: Array.isArray(record.skills)
      ? record.skills.filter((item): item is string => typeof item === "string")
      : [],
    subjects: Array.isArray(record.subjects)
      ? record.subjects.filter(
          (item): item is string => typeof item === "string"
        )
      : [],
    projects: parsedProjects.success ? parsedProjects.data : [],
    links: parsedLinks.success ? parsedLinks.data : [],
    privacySettings: parsedPrivacy.success
      ? parsedPrivacy.data
      : { hideSchool: false, hideEmail: true, hideGrade: false },
    isPublic: record.isPublic,
    isPublished: record.isPublished,
    isFeaturedResearcher: record.isFeaturedResearcher,
    researchMentorTopic: record.researchMentorTopic,
    rawSourceText: record.rawSourceText,
    updatedAt: record.updatedAt.toISOString(),
  };

  const artifacts: StudioArtifact[] = record.artifacts.map((artifact) => ({
    id: artifact.id,
    type: artifact.type,
    title: artifact.title,
    sourceUrl: artifact.sourceUrl,
    extractedText: artifact.extractedText,
    createdAt: artifact.createdAt.toISOString(),
  }));

  return { profile, artifacts };
}

/**
 * Server Action that clears the current session cookie and redirects to login.
 */
async function signOutAction(): Promise<void> {
  "use server";
  await clearSessionCookie();
  redirect("/login");
}

/**
 * Authenticated student dashboard hosting the Profile Studio & Privacy Editor.
 */
export default async function DashboardPage() {
  const user = await getSessionUser();
  if (!user) {
    redirect("/login");
  }

  const { profile, artifacts } = await getOrCreateDashboardData(user);
  const isAdmin = user.role === "ADMIN";

  return (
    <div className="min-h-screen bg-chalk text-ink">
      <header className="sticky top-0 z-40 border-b border-[#E3DFF5] bg-white/95 backdrop-blur">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
          <div className="flex items-center gap-3">
            <Link
              href="/"
              className="flex items-center gap-2.5 focus:outline-none"
            >
              <span
                aria-hidden="true"
                className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5C1FD0] to-[#2F1AA3] text-white shadow-sm"
              >
                <svg
                  viewBox="0 0 24 24"
                  className="h-5 w-5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.1"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M12 3l2.2 5.3L19.5 10l-5.3 2.2L12 17.5l-2.2-5.3L4.5 10l5.3-1.7L12 3z" />
                </svg>
              </span>
              <div className="flex items-baseline gap-1.5">
                <span className="text-base font-bold tracking-tight text-ink">
                  Buildemics
                </span>
                <span className="hidden rounded-md bg-lavender px-2 py-0.5 text-[11px] font-semibold text-deep sm:inline-block">
                  Studio
                </span>
              </div>
            </Link>
          </div>

          <nav
            aria-label="Dashboard navigation"
            className="flex flex-wrap items-center gap-2"
          >
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 rounded-xl px-3 py-2 text-xs font-medium text-ink/80 transition hover:bg-chalk hover:text-spark sm:text-sm"
            >
              <Compass className="h-4 w-4" />
              Directory
            </Link>

            <Link
              href="/dashboard"
              className="inline-flex items-center gap-1.5 rounded-xl bg-lavender px-3 py-2 text-xs font-semibold text-deep sm:text-sm"
            >
              <LayoutDashboard className="h-4 w-4 text-spark" />
              Dashboard
            </Link>

            {isAdmin ? (
              <Link
                href="/admin"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#DDD5FA] bg-white px-3 py-2 text-xs font-medium text-ink transition hover:border-spark hover:text-spark sm:text-sm"
              >
                <ShieldCheck className="h-4 w-4 text-spark" />
                Admin
              </Link>
            ) : null}

            <div className="hidden items-center gap-1.5 rounded-xl border border-[#E3DFF5] bg-chalk/70 px-3 py-1.5 text-xs font-medium text-ink md:inline-flex">
              <UserIcon className="h-3.5 w-3.5 text-spark" />
              <span className="max-w-[140px] truncate">{user.name}</span>
            </div>

            <form action={signOutAction}>
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DFF5] bg-white px-3 py-2 text-xs font-semibold text-ink transition hover:border-spark/50 hover:text-spark sm:text-sm"
              >
                <LogOut className="h-4 w-4" />
                Sign Out
              </button>
            </form>
          </nav>
        </div>
      </header>

      <main>
        <ProfileStudioClient
          initialProfile={profile}
          initialArtifacts={artifacts}
        />
      </main>
    </div>
  );
}
