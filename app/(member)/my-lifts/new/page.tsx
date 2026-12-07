import { randomUUID } from "node:crypto";
import Link from "next/link";
import { notFound } from "next/navigation";
import { z } from "zod";
import { LiftForm } from "@/components/lift-form";
import { exerciseCatalogue, myStats, requireProfile } from "@/lib/member/data";
import { londonToday } from "@/lib/member/fields";
import { submitAttempt } from "../../actions";

export default async function NewLift({ searchParams }: {
  searchParams: Promise<{ correct?: string; exercise?: string }>;
}) {
  const [{ client, profile, user }, query, exercises] = await Promise.all([requireProfile(), searchParams, exerciseCatalogue()]);
  if (!exercises?.length) return <section className="panel"><h1>Record a lift</h1><p role="status">Exercises are temporarily unavailable.</p></section>;

  let correction = null;
  if (query.correct !== undefined) {
    if (!z.uuid().safeParse(query.correct).success) notFound();
    const { data, error } = await client.from("lift_attempts")
      .select("id,exercise_id,load_kg,bodyweight_kg,performed_on,notes")
      .eq("id", query.correct).eq("user_id", user.id).in("status", ["submitted", "verified", "rejected"]).maybeSingle();
    if (error) throw new Error("Unable to load lift for correction");
    const exercise = exercises.find((entry) => entry.id === data?.exercise_id);
    if (!data || !exercise) notFound();
    correction = { original: data, exercise };
  }
  const stats = await myStats(client);
  const today = londonToday();
  const defaults = correction ? {
    exercise: correction.exercise.slug, date: correction.original.performed_on,
    weight: correction.original.bodyweight_kg, load: correction.original.load_kg, notes: correction.original.notes,
  } : {
    exercise: exercises.find((exercise) => exercise.slug === query.exercise)?.slug ?? "",
    date: today, weight: profile.bodyweight_kg,
  };

  return <section className="panel">
    <p><Link href="/my-lifts">My lifts</Link></p>
    <h1>{correction ? "Correct a lift" : "Record a lift"}</h1>
    <p>{correction ? "The original lift stays in your history as superseded." :
      "Enter the actual 1RM you performed. Follow the centre’s safety rules."}</p>
    {!stats && <p role="status">Personal bests are temporarily unavailable.</p>}
    <LiftForm action={submitAttempt.bind(null, correction?.original.id ?? null)} exercises={exercises}
      defaults={defaults} bests={stats?.bests ?? []} requestId={randomUUID()} latestDate={today} correction={Boolean(correction)} />
  </section>;
}
