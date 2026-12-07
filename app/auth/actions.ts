"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember, supabaseServer } from "@/lib/supabase/server";

const email = z.email().max(254);
const password = z.string().min(12).max(72).refine((value) => Buffer.byteLength(value) <= 72);
const actions = {
  login: "/login", register: "/register", forgot: "/forgot-password", reset: "/reset-password",
} as const;

export async function authenticate(action: keyof typeof actions, form: FormData) {
  if (!Object.hasOwn(actions, action)) redirect("/login");
  const failure = actions[action] + "?status=error";
  const client = await supabaseServer();
  if (!client) redirect(actions[action] + "?status=setup");
  const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
  const callback = new URL("/auth/callback", origin);
  const secret = password.safeParse(form.get("password"));
  if (action === "reset") {
    if (!secret.success) redirect(failure);
    await requireMember();
    if ((await client.auth.updateUser({ password: secret.data })).error) redirect(failure);
    await client.auth.signOut({ scope: "local" });
    redirect("/login?status=updated");
  }

  const address = email.safeParse(form.get("email"));
  if (!address.success) redirect(failure);
  if (action === "forgot") {
    callback.searchParams.set("flow", "recovery");
    await client.auth.resetPasswordForEmail(address.data, { redirectTo: callback.href });
    redirect("/forgot-password?status=sent");
  }
  if (!secret.success) redirect(failure);
  if (action === "register") {
    const { error } = await client.auth.signUp({
      email: address.data, password: secret.data, options: { emailRedirectTo: callback.href },
    });
    if (error && !["user_already_exists", "over_email_send_rate_limit"].includes(error.code ?? "")) redirect(failure);
    redirect("/register?status=sent");
  }
  const { error } = await client.auth.signInWithPassword({ email: address.data, password: secret.data });
  if (error) redirect(failure);
  redirect("/dashboard");
}

export async function logout() {
  const client = await supabaseServer();
  if (client && (await client.auth.signOut({ scope: "local" })).error) redirect("/profile?status=logout-error");
  redirect("/login");
}
