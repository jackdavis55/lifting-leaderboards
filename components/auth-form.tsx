import Link from "next/link";
import { authenticate } from "@/app/auth/actions";
import { requireMember } from "@/lib/supabase/server";

const titles = { login: "Log in", register: "Create an account", forgot: "Send reset link", reset: "Set a new password" };
const messages: Record<string, string> = {
  error: "We couldn’t complete the request. Check the details and try again.",
  setup: "Local authentication is unavailable until Supabase is configured.",
  sent: "If an email can be sent to that address, check your inbox for the link.",
  updated: "Password updated. Log in with your new password.",
  link: "This link is invalid or has expired. Request a new link and open it in this browser.",
};

export async function AuthForm({ kind, searchParams }: {
  kind: keyof typeof titles;
  searchParams: Promise<{ status?: string }>;
}) {
  if (kind === "reset") await requireMember();
  const { status } = await searchParams;
  const message = typeof status === "string" && Object.hasOwn(messages, status) ? messages[status] : null;
  return <section className="panel mx-auto max-w-lg">
    <h1>{titles[kind]}</h1>
    {message && <p role="status">{message}</p>}
    <form action={authenticate.bind(null, kind)} className="grid gap-5">
      {kind !== "reset" && <label>Email address<input name="email" type="email" autoComplete="email" maxLength={254} required /></label>}
      {kind !== "forgot" && <label>Password<input name="password" type="password" autoComplete={kind === "login" ? "current-password" : "new-password"} minLength={12} maxLength={72} required /></label>}
      {(kind === "register" || kind === "reset") && <p>Use at least 12 characters.</p>}
      <button className="button" type="submit">{titles[kind]}</button>
    </form>
    <p className="mt-6 flex flex-wrap gap-4">
      {kind !== "login" && <Link href="/login">Log in</Link>}
      {kind === "login" && <><Link href="/register">Create an account</Link><Link href="/forgot-password">Forgot password?</Link></>}
    </p>
  </section>;
}
