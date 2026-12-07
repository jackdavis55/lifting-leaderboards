import Link from "next/link";
import { exerciseCatalogue, myStats, requireProfile } from "@/lib/member/data";
import { formatDate, formatScore } from "@/lib/member/fields";

export default async function Dashboard({ searchParams }: { searchParams: Promise<{ exercise?: string }> }) {
  const [{ client, profile, user }, catalogue, query] = await Promise.all([requireProfile(), exerciseCatalogue(), searchParams]);
  const stats = await myStats(client);
  const exercise = catalogue?.find((entry) => entry.slug === query.exercise) ?? catalogue?.[0];
  const progress = exercise ? await client.from("lift_attempts").select("id,load_kg,performed_on")
    .eq("user_id", user.id).eq("exercise_id", exercise.id).in("status", ["submitted", "verified"])
    .order("performed_on", { ascending: false }).order("id").limit(10) : null;
  const history = progress?.data?.slice().reverse() ?? [];
  const peak = Math.max(1, ...history.map((entry) => entry.load_kg));

  return <div className="grid gap-5">
    <section className="panel">
      <h1>Dashboard</h1>
      <p>{profile.display_name} · {profile.public_opt_in ? "Public rankings enabled" : "Private rankings"}</p>
      <div className="flex flex-wrap items-center gap-5">
        <Link className="button" href="/my-lifts/new">Record a lift</Link><Link href="/my-lifts">Lift history</Link>
      </div>
    </section>
    <section className="panel">
      <h2>Personal bests</h2>
      {!stats || !catalogue ? <p role="status">Personal bests are temporarily unavailable.</p> : <>
        <p>{stats.completion} of 6 competition lifts completed. Absolute and relative bests can come from different attempts.</p>
        {profile.public_opt_in && <p>
          Overall absolute rank {stats.ranks.find((entry) => entry.slug === null && entry.mode === "absolute")?.rank ?? "—"}
          {" · "}Overall Pound for Pound rank {stats.ranks.find((entry) => entry.slug === null && entry.mode === "relative")?.rank ?? "—"}
        </p>}
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{catalogue.map((entry) => {
          const absolute = stats.bests.find((best) => best.slug === entry.slug && best.mode === "absolute");
          const relative = stats.bests.find((best) => best.slug === entry.slug && best.mode === "relative");
          const absoluteRank = stats.ranks.find((best) => best.slug === entry.slug && best.mode === "absolute");
          const relativeRank = stats.ranks.find((best) => best.slug === entry.slug && best.mode === "relative");
          return <article key={entry.id} className="rounded-lg border border-[var(--line)] p-4">
            <h3 className="mb-2 font-bold">{entry.name}</h3>
            <p>Absolute PB {absolute ? `${formatScore(absolute.score)} kg` : "—"}</p>
            <p>Relative PB {relative ? `${formatScore(relative.score)}%` : "—"}</p>
            {profile.public_opt_in && (absoluteRank || relativeRank) &&
              <p className="mt-1 text-sm">Public ranks {absoluteRank?.rank ?? "—"} absolute · {relativeRank?.rank ?? "—"} relative</p>}
            <Link className="mt-2 inline-block" href={`/my-lifts/new?exercise=${entry.slug}`}>Record {entry.name}</Link>
          </article>;
        })}</div>
      </>}
    </section>
    <section className="panel">
      <h2>Lift progress</h2>
      {catalogue?.length ? <>
        <form className="mb-5 flex flex-wrap items-end gap-3" method="get">
          <label>Exercise<select name="exercise" defaultValue={exercise?.slug}>
            {catalogue.map((entry) => <option key={entry.id} value={entry.slug}>{entry.name}</option>)}
          </select></label>
          <button className="button button-secondary" type="submit">View progress</button>
        </form>
        {progress?.error ? <p role="status">Lift progress is temporarily unavailable.</p> : history.length === 0
          ? <p>No eligible attempts for {exercise?.name} yet.</p>
          : <figure>
            <figcaption className="mb-2 font-semibold">{exercise?.name} · latest {history.length} eligible attempts (kg)</figcaption>
            <ol className="grid gap-3">{history.map((entry) => <li className="flex flex-wrap items-center gap-x-3 gap-y-1" key={entry.id}>
              <span className="w-28 text-sm">{formatDate(entry.performed_on)}</span>
              <span aria-hidden="true" className="h-3 min-w-16 flex-1 rounded bg-[var(--canvas)]">
                <span className="block h-full rounded bg-[var(--focus)]" style={{ width: `${entry.load_kg / peak * 100}%` }} />
              </span>
              <span className="w-20 text-right text-sm font-semibold">{formatScore(entry.load_kg)} kg</span>
            </li>)}</ol>
          </figure>}
      </> : <p role="status">Exercises are temporarily unavailable.</p>}
    </section>
  </div>;
}
