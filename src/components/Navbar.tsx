"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import {
  LogIn,
  LogOut,
  Menu,
  ShieldCheck,
  User as UserIcon,
  X,
} from "lucide-react";
import type { SessionUser } from "@/lib/auth";

export interface NavbarProps {
  user?: SessionUser | null;
}

/**
 * Sticky top navigation bar for the Buildemics Student Public Directory.
 * Supports SSR-injected session state as well as client fallback lookup.
 */
export function Navbar({ user }: NavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const [mobileOpen, setMobileOpen] = useState(false);
  const [signingOut, setSigningOut] = useState(false);
  const [resolvedUser, setResolvedUser] = useState<SessionUser | null>(
    user ?? null
  );

  useEffect(() => {
    if (user !== undefined) {
      setResolvedUser(user);
      return;
    }

    let cancelled = false;
    fetch("/api/auth/me")
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { user?: SessionUser | null } | null) => {
        if (!cancelled && data && "user" in data) {
          setResolvedUser(data.user ?? null);
        }
      })
      .catch(() => {
        // Ignore silent auth check failures in public navbar.
      });

    return () => {
      cancelled = true;
    };
  }, [user]);

  useEffect(() => {
    setMobileOpen(false);
  }, [pathname]);

  async function handleSignOut() {
    setSigningOut(true);
    try {
      await fetch("/api/auth/logout", { method: "POST" });
      setResolvedUser(null);
      setMobileOpen(false);
      router.push("/");
      router.refresh();
    } finally {
      setSigningOut(false);
    }
  }

  const isAdmin = resolvedUser?.role === "ADMIN";

  const navLinks = [
    { href: "/", label: "Directory", subtle: false },
    { href: "/dashboard", label: "My Profile", subtle: false },
    {
      href: "/admin",
      label: "Admin",
      subtle: !isAdmin,
    },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[#E3DFF5] bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between px-4 sm:px-6 lg:px-8">
        <Link
          href="/"
          className="group flex items-center gap-2.5 focus:outline-none"
        >
          <span
            aria-hidden="true"
            className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-[#5C1FD0] to-[#2F1AA3] text-white shadow-sm transition-transform duration-200 group-hover:scale-105"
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
            <span className="text-base font-bold tracking-tight text-ink sm:text-lg">
              Buildemics
            </span>
            <span className="hidden rounded-md bg-lavender px-2 py-0.5 text-[11px] font-semibold text-deep sm:inline-block">
              Directory
            </span>
          </div>
        </Link>

        {/* Desktop navigation */}
        <nav
          aria-label="Primary navigation"
          className="hidden items-center gap-1 md:flex"
        >
          {navLinks.map((link) => {
            const active =
              link.href === "/"
                ? pathname === "/"
                : pathname.startsWith(link.href);

            return (
              <Link
                key={link.href}
                href={link.href}
                className={`inline-flex items-center gap-1.5 rounded-xl px-3.5 py-2 text-sm font-medium transition-colors ${
                  active
                    ? "bg-lavender text-deep"
                    : link.subtle
                      ? "text-ink/55 hover:bg-chalk hover:text-spark"
                      : "text-ink/80 hover:bg-chalk hover:text-spark"
                }`}
              >
                {link.href === "/admin" && isAdmin && (
                  <ShieldCheck className="h-4 w-4 text-spark" />
                )}
                {link.label}
              </Link>
            );
          })}
        </nav>

        {/* Desktop auth actions */}
        <div className="hidden items-center gap-3 md:flex">
          {resolvedUser ? (
            <>
              <div className="flex items-center gap-2 rounded-xl border border-[#E3DFF5] bg-chalk/70 px-3 py-1.5 text-xs font-medium text-ink">
                <UserIcon className="h-3.5 w-3.5 text-spark" />
                <span className="max-w-[140px] truncate">
                  {resolvedUser.name}
                </span>
                {isAdmin && (
                  <span className="rounded bg-lavender px-1.5 py-0.5 text-[10px] font-semibold uppercase tracking-wide text-deep">
                    Admin
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={handleSignOut}
                disabled={signingOut}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#E3DFF5] bg-white px-3.5 py-2 text-sm font-medium text-ink transition-colors hover:border-spark/40 hover:text-spark disabled:opacity-60"
              >
                <LogOut className="h-4 w-4" />
                <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
              </button>
            </>
          ) : (
            <Link
              href="/login"
              className="inline-flex items-center gap-1.5 rounded-xl bg-spark px-4 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-deep"
            >
              <LogIn className="h-4 w-4" />
              <span>Sign In</span>
            </Link>
          )}
        </div>

        {/* Mobile menu button */}
        <button
          type="button"
          onClick={() => setMobileOpen((prev) => !prev)}
          aria-expanded={mobileOpen}
          aria-label="Toggle navigation menu"
          className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-[#E3DFF5] bg-white text-ink transition-colors hover:border-spark/40 hover:text-spark md:hidden"
        >
          {mobileOpen ? (
            <X className="h-5 w-5" />
          ) : (
            <Menu className="h-5 w-5" />
          )}
        </button>
      </div>

      {/* Mobile navigation drawer */}
      {mobileOpen && (
        <div className="border-t border-[#E3DFF5] bg-white px-4 pb-4 pt-3 md:hidden">
          <nav className="flex flex-col gap-1">
            {navLinks.map((link) => {
              const active =
                link.href === "/"
                  ? pathname === "/"
                  : pathname.startsWith(link.href);

              return (
                <Link
                  key={link.href}
                  href={link.href}
                  className={`flex items-center justify-between rounded-xl px-3.5 py-2.5 text-sm font-medium transition-colors ${
                    active
                      ? "bg-lavender text-deep"
                      : link.subtle
                        ? "text-ink/60 hover:bg-chalk hover:text-spark"
                        : "text-ink hover:bg-chalk hover:text-spark"
                  }`}
                >
                  <span>{link.label}</span>
                  {link.href === "/admin" && isAdmin && (
                    <ShieldCheck className="h-4 w-4 text-spark" />
                  )}
                </Link>
              );
            })}
          </nav>

          <div className="mt-3 border-t border-[#E3DFF5] pt-3">
            {resolvedUser ? (
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2 text-xs font-medium text-ink">
                  <UserIcon className="h-4 w-4 shrink-0 text-spark" />
                  <span className="truncate">{resolvedUser.name}</span>
                </div>
                <button
                  type="button"
                  onClick={handleSignOut}
                  disabled={signingOut}
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-xl border border-[#E3DFF5] bg-chalk px-3.5 py-2 text-xs font-semibold text-ink hover:border-spark/40 hover:text-spark disabled:opacity-60"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>{signingOut ? "Signing out..." : "Sign Out"}</span>
                </button>
              </div>
            ) : (
              <Link
                href="/login"
                className="flex w-full items-center justify-center gap-2 rounded-xl bg-spark px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-deep"
              >
                <LogIn className="h-4 w-4" />
                <span>Sign In</span>
              </Link>
            )}
          </div>
        </div>
      )}
    </header>
  );
}
