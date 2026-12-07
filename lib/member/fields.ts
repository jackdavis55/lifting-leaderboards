import { z } from "zod";
import type { Enums } from "@/lib/supabase/database.types";

export const sexes = ["male", "female", "prefer_not_to_say"] as const;
export const ageBands = ["18-29", "30-39", "40-49", "50-59", "60-69", "70+"] as const;
export const sexLabels: Record<Enums<"sex_category">, string> = {
  male: "Male", female: "Female", prefer_not_to_say: "Prefer not to say",
};

export function bandForAge(age: number) {
  if (age < 30) return "18-29";
  if (age >= 70) return "70+";
  return ageBands[Math.floor(age / 10) - 2];
}

export function londonToday() {
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit",
  }).formatToParts();
  const part = (type: string) => parts.find((entry) => entry.type === type)?.value;
  return [part("year"), part("month"), part("day")].join("-");
}

export const kg = z.string().trim().regex(/^\d+(\.\d{1,2})?$/, "Use up to two decimal places.").transform(Number);
const bodyweight = kg.pipe(z.number().min(20, "Enter at least 20 kg.").max(500, "Enter no more than 500 kg."));

export const profileFields = z.object({
  alias: z.string().trim().min(2, "Enter at least two characters.").max(40, "Use no more than 40 characters."),
  sex: z.enum(sexes, "Choose a sex category."),
  ageBand: z.enum(ageBands, "Choose an age category."),
  age: z.union([
    z.literal("").transform(() => null),
    z.string().trim().regex(/^\d{2,3}$/).transform(Number).pipe(z.number().int().min(18).max(120)),
  ], "Enter a whole age from 18 to 120, or leave it blank."),
  weight: bodyweight,
  sharing: z.enum(["private", "public"], "Choose whether to appear on the leaderboard."),
}).refine(({ age, ageBand }) => age === null || bandForAge(age) === ageBand, {
  path: ["age"], message: "Choose the age category that matches your age.",
});

export const attemptFields = z.object({
  exercise: z.string().min(1).max(40),
  load: kg,
  date: z.iso.date().refine((value) => value <= londonToday(), "Choose today or an earlier date."),
  weight: bodyweight,
  notes: z.string().trim().max(1000, "Use no more than 1,000 characters."),
  request: z.uuid(),
  confirm: z.literal("yes", "Confirm this was an actual one-repetition maximum."),
});

export const formatScore = (score: number) => score.toLocaleString("en-GB", { maximumFractionDigits: 2 });
export const formatDate = (date: string) => new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeZone: "UTC",
}).format(new Date(date + "T00:00:00Z"));
