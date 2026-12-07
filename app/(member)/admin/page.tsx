import Link from "next/link";
import { moderationLabels, moderationStatuses, requireAdmin } from "@/lib/member/admin";
import { formatDate, formatScore } from "@/lib/member/fields";
import { readPage, type SearchParams } from "@/lib/ranking/query";
import { moderateAttempt } from "./actions";

const feedback = {
  saved: "Moderation decision recorded.",
  invalid: "Choose a decision and enter a reason of up to 500 characters.",
  unavailable: "This attempt could not be moderated. It may already have been updated.",
};

const auditTime = new Intl.DateTimeFormat("en-GB", {
  dateStyle: "medium", timeStyle: "short", timeZone: "Europe/London",
});

export default async function Admin({ searchParams }: { searchParams: Promise<SearchParams> }) {
  const [{ client }, query] = await Promise.all([requireAdmin(), searchParams]);
  const queue = moderationStatuses.find((status) => status === query.queue) ?? "submitted";
  const page = readPage(query.page);
  const auditPage = readPage(query.audit);
  const pageSize = 25;
  const auditStart = (auditPage - 1) * pageSize;
  const [entries, audit, deletion] = await Promise.all([
    client.rpc("admin_moderation_queue", { p_status: queue, p_offset: (page - 1) * pageSize }),
    client.from("moderation_events").select("id,attempt_id,action,reason,created_at")
      .order("created_at", { ascending: false }).order("id").range(auditStart, auditStart + pageSize),
    client.rpc("admin_deletion_requests"),
  ]);
  const message = typeof query.result === "string" && Object.hasOwn(feedback, query.result)
    ? feedback[query.result as keyof typeof feedback] : null;
  const queueLink = (page: number) => `/admin?queue=${queue}&page=${page}&audit=${auditPage}#queue`;
  const auditLink = (auditPage: number) => `/admin?queue=${queue}&page=${page}&audit=${auditPage}#audit`;
  return <div className="grid gap-5">
    <section className="panel" id="queue">
      <h1>Administration</h1>
      <h2>Moderation queue</h2>
      <nav aria-label="Moderation queue filters" className="mb-5 flex flex-wrap gap-2">
        {moderationStatuses.map((status) => <Link key={status} href={`/admin?queue=${status}`}
          aria-current={queue === status ? "page" : undefined}
          className={`button ${queue === status ? "" : "button-secondary"}`}>{moderationLabels[status]}</Link>)}
      </nav>
      {message && <p role="status">{message}</p>}
      {entries.error ? <p role="status">The moderation queue is temporarily unavailable.</p> :
        entries.data.length === 0 ? <p>No attempts in this queue.</p> :
          <ul className="grid gap-4">{entries.data.slice(0, pageSize).map((entry) => (
            <li key={entry.attempt_id} className="rounded-lg border border-[var(--line)] p-4">
              <h3 className="break-words font-bold">{entry.alias} · {entry.exercise_name} · {formatScore(entry.load_kg)} kg</h3>
              <p>{formatDate(entry.performed_on)}{entry.needs_review ? " · Load flagged for review" : ""}</p>
              <form action={moderateAttempt} className="mt-3 grid max-w-xl gap-2">
                <input type="hidden" name="attempt" value={entry.attempt_id} />
                <input type="hidden" name="queue" value={queue} />
                <input type="hidden" name="page" value={page} />
                <label>Decision reason<textarea name="reason" maxLength={500} rows={2} required /></label>
                <div className="flex flex-wrap gap-2">
                  {queue !== "verified" && <button className="button" name="action" value="verified">Approve</button>}
                  {queue !== "rejected" && <button className="button button-secondary" name="action" value="rejected">Reject</button>}
                </div>
              </form>
            </li>
          ))}</ul>}
      {(page > 1 || (entries.data?.length ?? 0) > pageSize) && <nav aria-label="Queue pagination" className="mt-4 flex flex-wrap gap-4">
        {page > 1 && <Link href={queueLink(page - 1)}>Previous queue page</Link>}
        <span>Page {page}</span>
        {(entries.data?.length ?? 0) > pageSize && <Link href={queueLink(page + 1)}>Next queue page</Link>}
      </nav>}
    </section>
    <section className="panel" id="audit">
      <h2>Moderation history</h2>
      {audit.error ? <p role="status">Moderation history is temporarily unavailable.</p> : audit.data.length === 0
        ? <p>No decisions recorded on this page.</p> : <ul className="grid gap-4">{audit.data.slice(0, pageSize).map((event) => (
          <li key={event.id}>
            <strong>{event.action === "verified" ? "Approved" : "Rejected"}</strong> · <time dateTime={event.created_at}>
              {auditTime.format(new Date(event.created_at))}
            </time>
            <p className="break-words">{event.reason}</p>
            <p className="break-all text-sm">Attempt {event.attempt_id}</p>
          </li>
        ))}</ul>}
      {(auditPage > 1 || (audit.data?.length ?? 0) > pageSize) && <nav aria-label="Audit pagination" className="mt-4 flex flex-wrap gap-4">
        {auditPage > 1 && <Link href={auditLink(auditPage - 1)}>Previous audit page</Link>}
        <span>Page {auditPage}</span>
        {(audit.data?.length ?? 0) > pageSize && <Link href={auditLink(auditPage + 1)}>Next audit page</Link>}
      </nav>}
    </section>
    <section className="panel">
      <h2>Account deletion requests</h2>
      <p>A trusted operator reviews these requests and completes deletion through the database.</p>
      {deletion.error ? <p role="status">Deletion requests are temporarily unavailable.</p> : deletion.data.length === 0
        ? <p>No pending deletion requests.</p> : <ul className="grid gap-2">{deletion.data.map((request) => (
          <li key={request.request_id} className="break-all">
            <time dateTime={request.requested_at}>{formatDate(request.requested_at.slice(0, 10))}</time> · {request.request_id}
          </li>
        ))}</ul>}
    </section>
  </div>;
}
