import { cache } from "react";
import { redirect } from "next/navigation";
import { z } from "zod";
import { requireMember, supabaseServer } from "@/lib/supabase/server";

export const memberProfile = cache(async () => {
  const { client, user } = await requireMember();
  const { data, error } = await client.from("profiles")
    .select("display_name, sex_category, age_category, age_years, bodyweight_kg, public_opt_in, bodyweight_consent_at")
    .eq("id", user.id).maybeSingle();
  if (error) throw new Error("Unable to load member profile");
  return { client, user, profile: data };
});

export async function requireProfile() {
  const member = await memberProfile();
  if (!member.profile) redirect("/onboarding");
  return { ...member, profile: member.profile };
}

export const exerciseCatalogue = cache(async () => {
  const client = await supabaseServer();
  if (!client) return null;
  const { data, error } = await client.from("exercises")
    .select("id, slug, name, measurement_convention, allows_zero, maximum_kg, review_above_kg")
    .order("sort_order");
  return error ? null : data;
});

export type Exercise = NonNullable<Awaited<ReturnType<typeof exerciseCatalogue>>>[number];

const mode = z.enum(["absolute", "relative"]);
const status = z.enum(["submitted", "verified", "rejected", "withdrawn", "superseded"]);
const statsFields = z.object({
  completion: z.number(),
  bests: z.array(z.object({ mode, slug: z.string(), score: z.number(), status })),
  ranks: z.array(z.object({ mode, slug: z.string().nullable(), rank: z.number() })),
});

export async function myStats(client: Awaited<ReturnType<typeof requireMember>>["client"]) {
  const result = await client.rpc("get_my_stats");
  return result.error ? null : statsFields.safeParse(result.data).data ?? null;
}
