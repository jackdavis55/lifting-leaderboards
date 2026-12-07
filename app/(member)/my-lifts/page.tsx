import Link from "next/link";
import { exerciseCatalogue, requireProfile } from "@/lib/member/data";
import { formatDate, formatScore } from "@/lib/member/fields";
import { readPage } from "@/lib/ranking/query";
import { withdrawAttempt } from "../actions";

const messages = {
  recorded: "Lift recorded.", corrected: "Correction saved.", withdrawn: "Lift withdrawn.",
  error: "This lift could not be withdrawn.", confirm: "Confirm withdrawal to remove this lift from rankings.",
};

const inactiveLabels = { rejected: "Rejected", withdrawn: "Withdrawn", superseded: "Superseded" };

export default async function MyLifts({ searchParams }: { searchParams: Promise<{ status?: string; page?: string }> }) {
  const [{ client, user }, query, catalogue] = await Promise.all([requireProfile(), searchParams, exerciseCatalogue()]);
  const page = readPage(query.page);
  const size = 20;
  const start = (page - 1) * size;
  const { data, error } = await client.from("lift_attempts")
    .select("id,exercise_id,load_kg,bodyweight_kg,performed_on,notes,status")
    .eq("user_id", user.id).order("performed_on", { ascending: false }).order("id").range(start, start + size);
  const message = query.status && Object.hasOwn(messages, query.status) ? messages[query.status as keyof typeof messages] : null;

  return <section className="panel">
    <h1>My Lifts</h1>
    <div className="mb-6 flex flex-wrap items-center gap-4">
      <Link className="button" href="/my-lifts/new">Record a lift</Link><Link href="/dashboard">Personal bests</Link>
    </div>
    {message && <p role="status">{message}</p>}
    {(error || !catalogue) ? <p role="status">Lift history is temporarily unavailable.</p>
      : data.length === 0 ? <p>{page === 1 ? "You haven’t recorded any lifts yet." : "There are no lifts on this page."}</p>
      : <ul className="grid gap-4">{data.slice(0, size).map((lift) => {
        const exercise = catalogue.find((entry) => entry.id === lift.exercise_id);
        const canChange = ["submitted", "verified", "rejected"].includes(lift.status);
        return <li className="rounded-lg border border-[var(--line)] p-4" key={lift.id}>
          <h2>{exercise?.name ?? "Archived exercise"} <span className="text-base">· {formatScore(lift.load_kg)} kg</span></h2>
          <p>{formatDate(lift.performed_on)} · {formatScore(lift.bodyweight_kg)} kg bodyweight{lift.status in inactiveLabels ? ` · ${inactiveLabels[lift.status as keyof typeof inactiveLabels]}` : ""}</p>
          {lift.notes && <p className="mt-2 whitespace-pre-wrap break-words">{lift.notes}</p>}
          {canChange && <div className="mt-3 flex flex-wrap items-start gap-x-6 gap-y-2">
            {exercise && <Link href={`/my-lifts/new?correct=${lift.id}`}>Correct lift</Link>}
            <details>
              <summary className="cursor-pointer underline">Withdraw lift</summary>
              <form action={withdrawAttempt.bind(null, lift.id)} className="mt-2">
                <label className="choice"><input type="checkbox" name="confirm" value="yes" required />Remove this lift from eligible rankings</label>
                <button className="button button-secondary" type="submit">Confirm withdrawal</button>
              </form>
            </details>
          </div>}
        </li>;
      })}</ul>}
    {(page > 1 || (data?.length ?? 0) > size) && <nav className="mt-6 flex flex-wrap gap-5" aria-label="Lift history pagination">
      {page > 1 && <Link href={`/my-lifts?page=${page - 1}`}>Previous page</Link>}
      <span>Page {page}</span>
      {(data?.length ?? 0) > size && <Link href={`/my-lifts?page=${page + 1}`}>Next page</Link>}
    </nav>}
  </section>;
}
