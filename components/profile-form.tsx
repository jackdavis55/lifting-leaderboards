"use client";

import { useActionState, useState } from "react";
import type { Enums } from "@/lib/supabase/database.types";
import { ageBands, sexes, sexLabels } from "@/lib/member/fields";

interface ProfileValues {
  display_name: string;
  sex_category: Enums<"sex_category">;
  age_category: Enums<"age_category">;
  age_years: number | null;
  bodyweight_kg: number;
  public_opt_in: boolean;
  bodyweight_consent_at: string | null;
}

export function ProfileForm({ profile, action }: {
  profile?: ProfileValues;
  action: (message: string, form: FormData) => Promise<string>;
}) {
  const [message, submit, pending] = useActionState(action, "");
  const [draft, setDraft] = useState({
    alias: profile?.display_name ?? "",
    sex: profile?.sex_category ?? "",
    ageBand: profile?.age_category ?? "",
    age: profile?.age_years?.toString() ?? "",
    weight: profile?.bodyweight_kg.toString() ?? "",
    sharing: profile ? (profile.public_opt_in ? "public" : "private") : "",
  });
  const [shareBodyweight, setShareBodyweight] = useState(Boolean(profile?.bodyweight_consent_at));
  function change(field: keyof typeof draft, value: string) {
    setDraft((previous) => ({ ...previous, [field]: value }));
  }
  return <form action={submit} className="grid max-w-xl gap-5">
    <label>Display name<input name="alias" value={draft.alias} onChange={(event) => change("alias", event.target.value)} minLength={2} maxLength={40} required /></label>
    <div className="grid gap-4 sm:grid-cols-2">
      <label>Sex category<select name="sex" value={draft.sex} onChange={(event) => change("sex", event.target.value)} required>
        <option value="" disabled>Choose a category</option>
        {sexes.map((sex) => <option value={sex} key={sex}>{sexLabels[sex]}</option>)}
      </select></label>
      <label>Age category<select name="ageBand" value={draft.ageBand} onChange={(event) => change("ageBand", event.target.value)} required>
        <option value="" disabled>Choose a category</option>
        {ageBands.map((band) => <option key={band}>{band}</option>)}
      </select></label>
      <label>Age in years (optional)<input name="age" type="number" min="18" max="120" step="1" inputMode="numeric"
        value={draft.age} onChange={(event) => change("age", event.target.value)} aria-describedby="age-help" /></label>
      <label>Bodyweight (kg)<input name="weight" type="number" step="0.01" min="20" max="500" inputMode="decimal"
        value={draft.weight} onChange={(event) => change("weight", event.target.value)} required /></label>
    </div>
    <p id="age-help">If you enter your age, update it each year. Your age in years stays private.</p>
    <fieldset aria-describedby="sharing-help">
      <legend className="font-bold">Public leaderboard visibility</legend>
      <p id="sharing-help">Public rankings show your alias, sex and age categories, and scores. Showing lift weights alongside relative scores lets others estimate your bodyweight at those attempts. You can change your choice at any time.</p>
      <label className="choice"><input type="radio" name="sharing" value="private" required checked={draft.sharing === "private"} onChange={() => change("sharing", "private")} />Keep my rankings private</label>
      <label className="choice"><input type="radio" name="sharing" value="public" required checked={draft.sharing === "public"} onChange={() => change("sharing", "public")} />Show my rankings publicly</label>
      <label className="choice"><input type="checkbox" name="shareBodyweight" value="yes" disabled={draft.sharing !== "public"}
        checked={draft.sharing === "public" && shareBodyweight} onChange={(event) => setShareBodyweight(event.target.checked)} />
        Show my current profile bodyweight on public rankings</label>
    </fieldset>
    {message && <p role="alert" className="form-error">{message}</p>}
    <button className="button justify-self-start" disabled={pending}>{pending ? "Saving…" : "Save profile"}</button>
  </form>;
}
