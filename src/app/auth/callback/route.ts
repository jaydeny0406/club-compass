import { NextResponse, type NextRequest } from "next/server";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { claimMembershipsAndRoute } from "@/features/auth/post-sign-in";

/** OAuth (Google) redirect target: exchange the code for a session, then claim memberships. */
export async function GET(request: NextRequest) {
  const code = request.nextUrl.searchParams.get("code");
  const next = request.nextUrl.searchParams.get("next");
  const origin = request.nextUrl.origin;

  if (!code) return NextResponse.redirect(new URL("/login?error=auth", origin));

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.exchangeCodeForSession(code);
  if (error) return NextResponse.redirect(new URL("/login?error=auth", origin));

  const destination = await claimMembershipsAndRoute(next);
  return NextResponse.redirect(new URL(destination, origin));
}
