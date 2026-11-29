"use server";
import { redirect } from "next/navigation";
import { z } from "zod";
import { passwordLoginEnabled } from "@/lib/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";
import { claimMembershipsAndRoute } from "./post-sign-in";

export type PasswordSignInState = { error?: string };

const passwordSignIn = z.object({
  email: z.string().trim().toLowerCase().email("Enter an email address."),
  password: z.string().min(1, "Enter the password."),
  next: z.string().optional(),
});

/** Local development only: email/password for seeded test accounts. */
export async function signInWithPasswordAction(
  _prev: PasswordSignInState,
  formData: FormData,
): Promise<PasswordSignInState> {
  if (!passwordLoginEnabled) return { error: "Password sign-in is not available. Use Google." };

  const parsed = passwordSignIn.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message ?? "Check the form." };

  const supabase = await createSupabaseServerClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) return { error: "That email and password did not match a test account." };

  redirect(await claimMembershipsAndRoute(parsed.data.next ?? null));
}
