import Link from "next/link";
import { exerciseCatalogue } from "@/lib/member/data";
import { formatScore } from "@/lib/member/fields";
import { supabaseServer } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function Home() {
  const [client, catalogue] = await Promise.all([supabaseServer(), exerciseCatalogue()]);
  const leaders = client ? await client.rpc("get_leaderboard", { page_size: 3 }) : null;
  return <>
    <section className="hero panel mb-6">
      <h1>Strength Leaderboard</h1>
      <p className="max-w-prose text-lg">Track personal bests across six lifts at Active Life Centre Coxhoe and compare your results with members who choose to share theirs.</p>
      <div className="flex flex-wrap items-center gap-5">
        <Link className="button" href="/register">Create an account</Link>
        <Link href="/leaderboards">View rankings</Link>
      </div>
    </section>
    <div className="grid gap-4 md:grid-cols-2">
      <section className="panel">
        <h2>{catalogue?.length === 6 ? "Six competition lifts" : "Competition lifts"}</h2>
        <p>Flat Bench Press, Incline Bench Press, Squat, Deadlift, Overhead Press and Weighted Pull Up.</p>
        <Link href="/rules">Read the draft lift rules</Link>
      </section>
      <section className="panel">
        <h2>Overall absolute leaders</h2>
        {!leaders || leaders.error ? <p role="status">Rankings are temporarily unavailable.</p>
          : leaders.data.length === 0 ? <p>No opted-in members have completed all six lifts.</p>
          : <ul className="mb-4 grid max-w-xl gap-2">{leaders.data.map((entry) => <li className="flex flex-wrap items-baseline gap-x-3" key={entry.public_id}>
            <span className="font-semibold">#{entry.rank}</span><span className="min-w-0 grow break-words">{entry.alias}</span>
            <span>{formatScore(entry.score)} kg</span>
          </li>)}</ul>}
        <Link href="/leaderboards">See all rankings</Link>
      </section>
    </div>
  </>;
}
