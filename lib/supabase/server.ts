import { createServerClient } from "@supabase/ssr";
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

export async function requireMember() {
  const client = await supabaseServer();
  const identity = await client?.auth.getUser();
  if (!client || identity?.error || !identity?.data.user) redirect("/login");
  return { client, user: identity.data.user };
}
