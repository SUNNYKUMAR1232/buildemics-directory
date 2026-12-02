import { randomBytes } from "crypto";
import { NextResponse } from "next/server";
import { z } from "zod";
import {
  createSessionToken,
  hashPassword,
  SessionUser,
  setSessionCookie,
} from "@/lib/auth";
import { prisma } from "@/lib/db";
import { slugifyName } from "@/types/profile";

const RegisterSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Full name must be at least 2 characters.")
    .max(120, "Full name is too long."),
  email: z
    .string()
    .trim()
    .email("Please enter a valid email address.")
    .transform((value) => value.toLowerCase()),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters.")
    .max(128, "Password is too long."),
});

async function generateUniqueSlug(name: string): Promise<string> {
  const baseSlug = slugifyName(name);
  const existingBase = await prisma.studentProfile.findUnique({
    where: { slug: baseSlug },
    select: { id: true },
  });

  if (!existingBase) {
    return baseSlug;
  }

  for (let attempt = 0; attempt < 5; attempt++) {
    const candidate = `${baseSlug}-${randomBytes(2).toString("hex")}`;
    const existing = await prisma.studentProfile.findUnique({
      where: { slug: candidate },
      select: { id: true },
    });
    if (!existing) {
      return candidate;
    }
  }

  return `${baseSlug}-${Date.now().toString(36)}`;
}

/**
 * Registers a new student user, initializes a private StudentProfile, and sets the session cookie.
 */
export async function POST(request: Request): Promise<NextResponse> {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { error: "Invalid JSON request body." },
      { status: 400 }
    );
  }

  const parsed = RegisterSchema.safeParse(body);
  if (!parsed.success) {
    const message =
      parsed.error.issues[0]?.message || "Invalid registration details.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const { name, email, password } = parsed.data;

  try {
    const existingUser = await prisma.user.findUnique({
      where: { email },
      select: { id: true },
    });

    if (existingUser) {
      return NextResponse.json(
        { error: "An account with this email already exists." },
        { status: 409 }
      );
    }

    const [passwordHash, slug] = await Promise.all([
      hashPassword(password),
      generateUniqueSlug(name),
    ]);

    const createdUser = await prisma.user.create({
      data: {
        name,
        email,
        passwordHash,
        role: "STUDENT",
        profile: {
          create: {
            slug,
            name,
            email,
            isPublic: false,
            isPublished: false,
          },
        },
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
      },
    });

    const user: SessionUser = {
      userId: createdUser.id,
      email: createdUser.email,
      name: createdUser.name,
      role: createdUser.role,
    };

    const token = await createSessionToken(user);
    await setSessionCookie(token);

    return NextResponse.json({ user }, { status: 201 });
  } catch (error) {
    console.error("Registration error:", error);
    return NextResponse.json(
      { error: "Unable to create account. Please try again." },
      { status: 500 }
    );
  }
}
