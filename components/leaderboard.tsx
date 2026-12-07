import Link from "next/link";
import { notFound } from "next/navigation";
import { exerciseCatalogue } from "@/lib/member/data";
import { ageBands, formatScore, sexes, sexLabels } from "@/lib/member/fields";
import { pageSize, rankingFilters, rankingHref, type SearchParams } from "@/lib/ranking/query";
import { supabaseServer } from "@/lib/supabase/server";
import type { Json } from "@/lib/supabase/database.types";

function liftScore(lifts: Json, slug: string) {
  const lift = lifts && typeof lifts === "object" && !Array.isArray(lifts) ? lifts[slug] : null;
  if (!lift || typeof lift !== "object" || Array.isArray(lift) || typeof lift.score !== "number") return null;
  return { score: lift.score, kg: typeof lift.load_kg === "number" ? lift.load_kg : null };
}

function LiftValue({ lift, relative }: { lift: ReturnType<typeof liftScore>; relative: boolean }) {
  if (!lift) return "—";
  return <>
    {relative && lift.kg !== null && <span className="block">{formatScore(lift.kg)} kg</span>}
    {formatScore(lift.score)}{relative ? "%" : ""}
  </>;
}

export async function Leaderboard({ slug, query }: { slug?: string; query: SearchParams }) {
  const filters = rankingFilters(query);
  const [catalogue, client] = await Promise.all([exerciseCatalogue(), supabaseServer()]);
  const exercise = catalogue?.find((entry) => entry.slug === slug);
  if (slug && catalogue && !exercise) notFound();
  const base = "/leaderboards";
  const path = exercise ? `${base}/${exercise.slug}` : base;
  const relative = filters.mode === "relative";
  const title = exercise?.name ?? "Overall";
  const result = client && catalogue ? await client.rpc("get_leaderboard", {
    exercise_slug: exercise?.slug,
    mode: filters.mode,
    sex_filter: filters.sex,
    age_filter: filters.age,
    page_size: pageSize + 1,
    offset: (filters.page - 1) * pageSize,
  }) : null;
  const rows = result?.data ?? [];
  const href = (url: string, page = 1) => rankingHref(url, { ...filters, page });
  const unit = relative ? "%" : "kg";

  return <section className="panel">
    <h1>{exercise?.name ?? "Rankings"}</h1>
    {catalogue && <nav aria-label="Leaderboard exercises" className="mb-5 flex flex-wrap gap-2">
      {[{ name: "Overall", slug: "" }, ...catalogue].map((entry) => {
        const target = entry.slug ? `${base}/${entry.slug}` : base;
        return <Link aria-current={target === path ? "page" : undefined} key={target}
          className={`button ${target === path ? "" : "button-secondary"}`} href={href(target)}>{entry.name}</Link>;
      })}
    </nav>}
    <nav aria-label="Ranking mode" className="mb-5 flex flex-wrap gap-2">
      <Link aria-current={!relative ? "page" : undefined} className={`button ${relative ? "button-secondary" : ""}`}
        href={rankingHref(path, { ...filters, mode: "absolute", page: 1 })}>Absolute</Link>
      <Link aria-current={relative ? "page" : undefined} className={`button ${relative ? "" : "button-secondary"}`}
        href={rankingHref(path, { ...filters, mode: "relative", page: 1 })}>Pound for Pound</Link>
    </nav>
    <form method="get" action={path} className="mb-6 flex flex-wrap items-end gap-4">
      {relative && <input type="hidden" name="mode" value="relative" />}
      <label>Sex category<select name="sex" defaultValue={filters.sex ?? ""}>
        <option value="">All categories</option>
        {sexes.map((sex) => <option key={sex} value={sex}>{sexLabels[sex]}</option>)}
      </select></label>
      <label>Age category<select name="age" defaultValue={filters.age ?? ""}>
        <option value="">All ages</option>
        {ageBands.map((band) => <option key={band}>{band}</option>)}
      </select></label>
      <button className="button button-secondary" type="submit">Apply filters</button>
    </form>
    <h2 id="leaderboard-table">{title} {relative ? "Pound for Pound" : "absolute"} rankings</h2>
    {exercise
      ? <p>{relative ? "Highest load as a percentage of bodyweight at that attempt." : `Highest recorded load in kilograms. ${exercise.measurement_convention}.`}</p>
      : <p>{relative ? "Sum of six best lift percentages, each using bodyweight at the selected attempt." :
          "Sum of six eligible personal bests in kilograms."} All six lifts are required.</p>}
    {(filters.sex || filters.age) && <p>Ranks are calculated within the selected categories.</p>}
    <p>Bodyweight shows the current profile value when the member chooses to share it.</p>
    {(!result || result.error) ? <p role="status">Rankings are temporarily unavailable.</p> : rows.length === 0
      ? <p>No eligible public rankings on this page.</p>
      : <div className="overflow-x-auto" tabIndex={0} role="region" aria-labelledby="leaderboard-table">
        <table className="w-full min-w-80 text-left">
          <caption className="sr-only">{title} competition rankings in {relative ? "percentages" : "kilograms"}</caption>
          <thead><tr>
            {["Rank", "Member", "Sex", "Age", "Bodyweight (kg)", ...(!exercise ? (catalogue ?? []).map((entry) => entry.name) : []),
              `${exercise ? "Score" : "Total"} (${unit})`].map((heading) =>
              <th key={heading} scope="col" className="border-b p-2">{heading}</th>)}
          </tr></thead>
          <tbody>{rows.slice(0, pageSize).map((row) => <tr key={row.public_id} className="border-b border-[var(--line)]">
            <td className="p-2">{row.rank}</td><th scope="row" className="p-2"><span className="block min-w-24 break-words">{row.alias}</span></th>
            <td className="p-2">{sexLabels[row.sex_category]}</td><td className="whitespace-nowrap p-2">{row.age_category}</td>
            <td className="p-2">{row.bodyweight_kg == null ? "—" : formatScore(row.bodyweight_kg)}</td>
            {!exercise && catalogue?.map((entry) => {
              const lift = liftScore(row.lifts, entry.slug);
              return <td key={entry.id} className="whitespace-nowrap p-2">
                <LiftValue lift={lift} relative={relative} />
              </td>;
            })}
            <td className="whitespace-nowrap p-2 font-semibold">{relative && exercise
              ? <LiftValue lift={liftScore(row.lifts, exercise.slug)} relative />
              : `${formatScore(row.score)}${relative ? "%" : ""}`}</td>
          </tr>)}</tbody>
        </table>
      </div>}
    {(filters.page > 1 || rows.length > pageSize) && <nav className="mt-6 flex flex-wrap gap-5" aria-label="Leaderboard pagination">
      {filters.page > 1 && <Link href={href(path, filters.page - 1)}>Previous page</Link>}
      <span>Page {filters.page}</span>
      {rows.length > pageSize && <Link href={href(path, filters.page + 1)}>Next page</Link>}
    </nav>}
  </section>;
}
