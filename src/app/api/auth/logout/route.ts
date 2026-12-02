import { NextResponse } from "next/server";
import { clearSessionCookie } from "@/lib/auth";

/**
 * Clears the session cookie and signs the current user out.
 */
export async function POST(): Promise<NextResponse> {
  await clearSessionCookie();
  return NextResponse.json({ ok: true });
}
