import { createServerClient } from "@supabase/ssr";
import { cache } from "react";
import type { AppDatabase } from "./app-database";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseConfig } from "./config";

export async function supabaseServer() {
  const config = supabaseConfig();
  if (!config) return null;
  const jar = await cookies();
  return createServerClient<AppDatabase>(config.url, config.key, {
    cookies: {
      getAll: () => jar.getAll(),
      setAll(values) {
        try {
          values.forEach(({ name, value, options }) => jar.set(name, value, options));
        } catch {
          // Server Components rely on the proxy to persist cookie refreshes.
        }
      },
    },
  });
}

export const getMember = cache(async () => {
  const client = await supabaseServer();
  const identity = await client?.auth.getUser();
  if (!client || identity?.error || !identity?.data.user) return null;
  return { client, user: identity.data.user };
});

export async function requireMember() {
  const member = await getMember();
  if (!member) redirect("/login");
  return member;
}
