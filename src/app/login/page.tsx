"use client";

import { useState, FormEvent } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  AlertCircle,
  ArrowLeft,
  GraduationCap,
  Loader2,
  Lock,
  Mail,
  ShieldCheck,
  Sparkles,
  User,
} from "lucide-react";

type AuthMode = "login" | "signup";

interface AuthResponseUser {
  userId: string;
  email: string;
  name: string;
  role: "STUDENT" | "ADMIN";
}

const DEMO_ACCOUNTS = {
  student: {
    email: "ananya.demo@buildemics.org",
    password: "Buildemics2026!",
  },
  admin: {
    email: "admin@buildemics.org",
    password: "BuildemicsAdmin2026!",
  },
} as const;

export default function LoginPage() {
  const router = useRouter();
  const [mode, setMode] = useState<AuthMode>("login");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState<
    null | "form" | "demo-student" | "demo-admin"
  >(null);

  function switchMode(nextMode: AuthMode) {
    setMode(nextMode);
    setError(null);
  }

  function redirectByRole(user: AuthResponseUser) {
    const destination = user.role === "ADMIN" ? "/admin" : "/dashboard";
    router.push(destination);
    router.refresh();
  }

  async function submitCredentials(
    endpoint: "/api/auth/login" | "/api/auth/register",
    payload: Record<string, string>,
    source: "form" | "demo-student" | "demo-admin"
  ) {
    setError(null);
    setSubmitting(source);

    try {
      const response = await fetch(endpoint, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = (await response.json()) as {
        user?: AuthResponseUser;
        error?: string;
      };

      if (!response.ok || !data.user) {
        setError(data.error || "Authentication failed. Please try again.");
        setSubmitting(null);
        return;
      }

      redirectByRole(data.user);
    } catch {
      setError("Network error while connecting to Buildemics. Please retry.");
      setSubmitting(null);
    }
  }

  async function handleFormSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (mode === "signup") {
      await submitCredentials(
        "/api/auth/register",
        { name, email, password },
        "form"
      );
      return;
    }

    await submitCredentials("/api/auth/login", { email, password }, "form");
  }

  async function handleDemoLogin(kind: "student" | "admin") {
    const credentials = DEMO_ACCOUNTS[kind];
    setMode("login");
    setEmail(credentials.email);
    setPassword(credentials.password);

    await submitCredentials(
      "/api/auth/login",
      {
        email: credentials.email,
        password: credentials.password,
      },
      kind === "student" ? "demo-student" : "demo-admin"
    );
  }

  const isBusy = submitting !== null;

  return (
    <div className="min-h-screen bg-chalk text-ink flex flex-col">
      <header className="w-full border-b border-[#E3DFF5] bg-white/80 backdrop-blur-sm">
        <div className="mx-auto flex max-w-5xl items-center justify-between px-4 py-3.5 sm:px-6">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-ink/80 transition-colors hover:text-spark"
          >
            <ArrowLeft className="h-4 w-4" />
            <span>Back to Public Directory</span>
          </Link>

          <Link href="/" className="inline-flex items-center gap-2">
            <span className="brand-gradient flex h-8 w-8 items-center justify-center rounded-lg text-white shadow-sm">
              <Sparkles className="h-4 w-4" />
            </span>
            <span className="text-base font-bold tracking-tight text-ink">
              Buildemics
            </span>
          </Link>
        </div>
      </header>

      <main className="flex flex-1 items-center justify-center px-4 py-10 sm:px-6">
        <div className="w-full max-w-md space-y-6">
          <div className="text-center space-y-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-lavender px-3 py-1 text-xs font-semibold text-spark border border-[#DDD5FA]">
              <GraduationCap className="h-3.5 w-3.5" />
              Student Research &amp; Builder Directory
            </span>
            <h1 className="text-2xl font-bold tracking-tight text-ink sm:text-3xl">
              {mode === "login"
                ? "Sign in to Buildemics"
                : "Create your student profile"}
            </h1>
            <p className="text-sm text-ink/70">
              {mode === "login"
                ? "Manage your AI-built portfolio, projects, and directory consent."
                : "Start with a private profile — nothing goes public without your opt-in."}
            </p>
          </div>

          <div className="brand-card bg-white p-6 sm:p-8 space-y-6">
            <div
              role="tablist"
              aria-label="Authentication mode"
              className="grid grid-cols-2 rounded-xl bg-chalk p-1 border border-[#E3DFF5]"
            >
              <button
                type="button"
                role="tab"
                aria-selected={mode === "login"}
                onClick={() => switchMode("login")}
                disabled={isBusy}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  mode === "login"
                    ? "bg-white text-spark shadow-sm"
                    : "text-ink/70 hover:text-ink"
                }`}
              >
                Login
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={mode === "signup"}
                onClick={() => switchMode("signup")}
                disabled={isBusy}
                className={`rounded-lg py-2 text-sm font-semibold transition-all ${
                  mode === "signup"
                    ? "bg-white text-spark shadow-sm"
                    : "text-ink/70 hover:text-ink"
                }`}
              >
                Sign Up
              </button>
            </div>

            {error && (
              <div
                role="alert"
                className="flex items-start gap-2.5 rounded-xl border border-red-200 bg-red-50 px-3.5 py-3 text-sm text-red-700"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <form onSubmit={handleFormSubmit} className="space-y-4">
              {mode === "signup" && (
                <div className="space-y-1.5">
                  <label
                    htmlFor="name"
                    className="block text-sm font-medium text-ink"
                  >
                    Full name
                  </label>
                  <div className="relative">
                    <User className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                    <input
                      id="name"
                      name="name"
                      type="text"
                      required
                      minLength={2}
                      autoComplete="name"
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder="Ananya Sharma"
                      disabled={isBusy}
                      className="w-full rounded-xl border border-[#D9D5EC] bg-white py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none focus:ring-2 focus:ring-spark/20 disabled:opacity-60"
                    />
                  </div>
                </div>
              )}

              <div className="space-y-1.5">
                <label
                  htmlFor="email"
                  className="block text-sm font-medium text-ink"
                >
                  Email address
                </label>
                <div className="relative">
                  <Mail className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                  <input
                    id="email"
                    name="email"
                    type="email"
                    required
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="you@school.edu"
                    disabled={isBusy}
                    className="w-full rounded-xl border border-[#D9D5EC] bg-white py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none focus:ring-2 focus:ring-spark/20 disabled:opacity-60"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label
                  htmlFor="password"
                  className="block text-sm font-medium text-ink"
                >
                  Password
                </label>
                <div className="relative">
                  <Lock className="pointer-events-none absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-ink/40" />
                  <input
                    id="password"
                    name="password"
                    type="password"
                    required
                    minLength={mode === "signup" ? 8 : 1}
                    autoComplete={
                      mode === "signup" ? "new-password" : "current-password"
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder={
                      mode === "signup"
                        ? "At least 8 characters"
                        : "Enter your password"
                    }
                    disabled={isBusy}
                    className="w-full rounded-xl border border-[#D9D5EC] bg-white py-2.5 pl-10 pr-3.5 text-sm text-ink placeholder:text-ink/40 focus:border-spark focus:outline-none focus:ring-2 focus:ring-spark/20 disabled:opacity-60"
                  />
                </div>
              </div>

              {mode === "signup" && (
                <p className="rounded-xl bg-lavender/70 px-3 py-2 text-xs text-ink/80 border border-[#E5DFFB]">
                  Consent-first privacy: your profile is created as{" "}
                  <strong className="font-semibold text-ink">private</strong>{" "}
                  and will only appear in the public directory after you
                  explicitly opt in.
                </p>
              )}

              <button
                type="submit"
                disabled={isBusy}
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-spark px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-deep focus:outline-none focus:ring-2 focus:ring-spark/40 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {submitting === "form" && (
                  <Loader2 className="h-4 w-4 animate-spin" />
                )}
                <span>
                  {mode === "login" ? "Sign In" : "Create Student Account"}
                </span>
              </button>
            </form>

            <div className="relative">
              <div className="absolute inset-0 flex items-center">
                <div className="w-full border-t border-[#E6E2F5]" />
              </div>
              <div className="relative flex justify-center text-xs uppercase tracking-wider">
                <span className="bg-white px-2.5 font-medium text-ink/50">
                  Evaluator Quick Access
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-[#DDD5FA] bg-lavender p-4 space-y-3">
              <p className="text-xs font-medium text-ink/75">
                Explore the student builder studio or admin moderation console
                with pre-seeded demo credentials:
              </p>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => handleDemoLogin("student")}
                  disabled={isBusy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-spark/30 bg-white px-3 py-2 text-xs font-semibold text-spark shadow-sm transition-colors hover:bg-spark hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting === "demo-student" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <GraduationCap className="h-3.5 w-3.5" />
                  )}
                  <span>Try Demo Student</span>
                </button>

                <button
                  type="button"
                  onClick={() => handleDemoLogin("admin")}
                  disabled={isBusy}
                  className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#CFC6F7] bg-white px-3 py-2 text-xs font-semibold text-deep shadow-sm transition-colors hover:bg-deep hover:text-white disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {submitting === "demo-admin" ? (
                    <Loader2 className="h-3.5 w-3.5 animate-spin" />
                  ) : (
                    <ShieldCheck className="h-3.5 w-3.5" />
                  )}
                  <span>Try Demo Admin</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
