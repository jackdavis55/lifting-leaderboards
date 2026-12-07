"use client";

import { useActionState, useState } from "react";
import type { Exercise } from "@/lib/member/data";
import { formatScore } from "@/lib/member/fields";

type Defaults = { exercise: string; date: string; weight: number; load?: number; notes?: string | null };

export function LiftForm({ exercises, defaults, requestId, bests, latestDate, correction, action }: {
  exercises: Exercise[];
  defaults: Defaults;
  requestId: string;
  bests: Array<{ mode: "absolute" | "relative"; slug: string; score: number }>;
  latestDate: string;
  correction: boolean;
  action: (message: string, form: FormData) => Promise<string>;
}) {
  const [message, submit, pending] = useActionState(action, "");
  const [exercise, setExercise] = useState(defaults.exercise);
  const [load, setLoad] = useState(defaults.load?.toString() ?? "");
  const [date, setDate] = useState(defaults.date);
  const [weight, setWeight] = useState(defaults.weight.toString());
  const [notes, setNotes] = useState(defaults.notes ?? "");
  const [confirmed, setConfirmed] = useState(false);
  const selected = exercises.find((entry) => entry.slug === exercise);
  const absolute = bests.find((entry) => entry.slug === exercise && entry.mode === "absolute");
  const relative = bests.find((entry) => entry.slug === exercise && entry.mode === "relative");
  const confirmLabel = correction
    ? "I confirm this actual 1RM replaces my original lift in eligible rankings."
    : "I confirm this is an actual one-repetition maximum.";

  return <form action={submit} className="grid max-w-xl gap-5">
    <input type="hidden" name="request" value={requestId} />
    {correction ? <><p className="font-bold">{selected?.name}</p><input type="hidden" name="exercise" value={exercise} /></> :
      <label>Exercise<select name="exercise" value={exercise} onChange={(event) => setExercise(event.target.value)} required>
        <option value="" disabled>Choose an exercise</option>
        {exercises.map((entry) => <option value={entry.slug} key={entry.id}>{entry.name}</option>)}
      </select></label>}
    {selected && <div className="rounded-lg bg-[var(--canvas)] p-4" aria-live="polite">
      <p>{selected.measurement_convention}{selected.allows_zero ? ". Enter 0 kg for an unassisted pull-up." : "."}</p>
      <p>Previous absolute PB {absolute ? `${formatScore(absolute.score)} kg` : "—"} · Previous relative PB {relative ? `${formatScore(relative.score)}%` : "—"}</p>
    </div>}
    <div className="grid gap-4 sm:grid-cols-2">
      <label>Load (kg)<input name="load" type="number" min={selected?.allows_zero ? "0" : "0.01"} max={selected?.maximum_kg}
        step="0.01" inputMode="decimal" value={load} onChange={(event) => setLoad(event.target.value)} required /></label>
      <label>Bodyweight at attempt (kg)<input name="weight" type="number" min="20" max="500"
        step="0.01" inputMode="decimal" value={weight} onChange={(event) => setWeight(event.target.value)} required /></label>
    </div>
    <label>Date performed<input name="date" type="date" max={latestDate} value={date}
      onChange={(event) => setDate(event.target.value)} required /></label>
    <label>Private notes (optional)<textarea name="notes" value={notes} onChange={(event) => setNotes(event.target.value)}
      maxLength={1000} rows={3} /></label>
    <label className="choice"><input type="checkbox" name="confirm" value="yes" checked={confirmed}
      onChange={(event) => setConfirmed(event.target.checked)} required />{confirmLabel}</label>
    {message && <p className="form-error" role="alert">{message}</p>}
    <button className="button justify-self-start" disabled={pending}>
      {pending ? "Saving…" : correction ? "Save correction" : "Record lift"}
    </button>
  </form>;
}
