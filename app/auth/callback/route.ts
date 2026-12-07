import { NextResponse } from "next/server";
import { supabaseServer } from "@/lib/supabase/server";

export async function GET(request: Request) {
  const params = new URL(request.url).searchParams;
  const origin = process.env.APP_ORIGIN ?? "http://localhost:3000";
  const code = params.get("code");
  const client = await supabaseServer();
  if (client && code && !(await client.auth.exchangeCodeForSession(code)).error) {
    const destination = params.get("flow") === "recovery" ? "/reset-password" : "/onboarding";
    return NextResponse.redirect(new URL(destination, origin));
  }
  return NextResponse.redirect(new URL("/login?status=link", origin));
}
