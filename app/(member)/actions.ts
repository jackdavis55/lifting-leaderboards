"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { exerciseCatalogue, requireProfile } from "@/lib/member/data";
import { attemptFields, profileFields } from "@/lib/member/fields";
import { requireMember } from "@/lib/supabase/server";

export async function saveProfile(onboarding: boolean, _message: string, form: FormData) {
  const { client } = await requireMember();
  const result = profileFields.safeParse(Object.fromEntries(form));
  if (!result.success) return result.error.issues[0].message;
  const { alias, sex, ageBand, age, weight, sharing } = result.data;
  const { error } = await client.rpc("update_profile", {
    p_alias: alias, p_sex: sex, p_age_band: ageBand, p_age: age,
    p_weight: weight, p_public: sharing === "public", p_share_bodyweight: form.get("shareBodyweight") === "yes",
  });
  if (error) return "Your profile could not be saved. Please try again.";
  redirect(onboarding ? "/dashboard" : "/profile?saved=1");
}

export async function submitAttempt(replaces: string | null, _message: string, form: FormData) {
  const { client } = await requireProfile();
  const result = attemptFields.safeParse(Object.fromEntries(form));
  if (!result.success) return result.error.issues[0].message;
  const { exercise, load, date, weight, notes, request } = result.data;
  const catalogue = await exerciseCatalogue();
  const selected = catalogue?.find((entry) => entry.slug === exercise);
  if (!selected) return "Choose an available exercise.";
  if ((!selected.allows_zero && load === 0) || load > selected.maximum_kg) {
    return `Enter ${selected.allows_zero ? "a load from 0" : "a positive load up"} to ${selected.maximum_kg} kg.`;
  }

  const { error } = await client.rpc("submit_attempt", {
    p_exercise: exercise, p_load: load, p_date: date, p_request: request,
    p_weight: weight, ...(notes ? { p_notes: notes } : {}), ...(replaces ? { p_supersedes: replaces } : {}),
  });
  if (error?.code === "42501") return "This lift is no longer available for correction.";
  if (error?.code === "P0001") return "You’ve reached the hourly submission limit. Try again later.";
  if (error) return "Your lift could not be saved. Check the values and try again.";
  redirect(replaces ? "/my-lifts?status=corrected" : "/my-lifts?status=recorded");
}

export async function withdrawAttempt(attempt: string, form: FormData) {
  const { client } = await requireProfile();
  if (!z.uuid().safeParse(attempt).success || form.get("confirm") !== "yes") {
    redirect("/my-lifts?status=confirm");
  }
  const { error } = await client.rpc("withdraw_attempt", { p_attempt: attempt });
  redirect(error ? "/my-lifts?status=error" : "/my-lifts?status=withdrawn");
}

export async function requestAccountDeletion(form: FormData) {
  const { client } = await requireMember();
  if (form.get("confirm") !== "yes") redirect("/profile?status=confirm-deletion#privacy");
  const { error } = await client.rpc("request_account_deletion");
  if (error) redirect("/profile?status=deletion-error#privacy");
  revalidatePath("/profile");
  redirect("/profile?status=deletion-requested#privacy");
}
