import Link from "next/link";
import { notFound } from "next/navigation";
import { Navbar } from "@/components/play/navbar";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  CATEGORIES,
  CATEGORY_LABELS,
  STATUSES,
  PRIORITIES,
  PAGE_SIZE,
  parseInboxQuery,
  feedbackSearchPattern,
} from "@/lib/feedback/validation";
import { updateFeedback, removeFeedback } from "./actions";
import "@/styles/feedback.css";
export const dynamic = "force-dynamic";
const displayLabel = (value: string) => value.charAt(0).toUpperCase() + value.slice(1);
const notices: Record<string, string> = {
  updated: "Feedback updated.",
  removed: "Feedback permanently removed.",
  invalid: "Invalid request or missing confirmation.",
  failed: "The change could not be confirmed.",
};
export default async function FeedbackInbox({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (!(await getVerifiedAdministrator().catch(() => null))) notFound();
  const params = await searchParams;
  const filters = parseInboxQuery(params);
  const offset = (filters.page - 1) * PAGE_SIZE;
  const admin = createAdminClient();
  let query = admin
    .from("player_feedback")
    .select(
      "id,category,title,message,status,priority,submitted_as_account,user_id,created_at,updated_at",
      { count: "exact" },
    );
  if (filters.category) query = query.eq("category", filters.category);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.priority) query = query.eq("priority", filters.priority);
  if (filters.search)
    query = query.ilike("search_text", feedbackSearchPattern(filters.search));
  const { data, error, count } = await query
    .order("created_at", { ascending: false })
    .order("id", { ascending: false })
    .range(offset, offset + PAGE_SIZE - 1);
  const notice =
    typeof params.notice === "string" && Object.hasOwn(notices, params.notice)
      ? notices[params.notice]
      : null;
  const href = (page: number) =>
    `/admin/feedback?${new URLSearchParams({ q: filters.search, category: filters.category, status: filters.status, priority: filters.priority, page: String(page) })}`;
  return (
    <>
      <Navbar />
      <main className="page-shell feedback-page">
        <div className="page-heading">
          <div>
            <h1>
              Player feedback<span className="title-period">.</span>
            </h1>
            <p>Private administrator inbox</p>
          </div>
          <Link href="/admin">Back to administration</Link>
        </div>
        <section className="feedback-panel">
          <form className="feedback-filters" method="get" action="/admin/feedback">
            <label>
              Search title or message
              <input name="q" maxLength={80} defaultValue={filters.search} />
            </label>
            <label>
              Category
              <select name="category" defaultValue={filters.category}>
                <option value="">All categories</option>
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {CATEGORY_LABELS[c]}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Status
              <select name="status" defaultValue={filters.status}>
                <option value="">All statuses</option>
                {STATUSES.map((s) => (
                  <option key={s} value={s}>
                    {displayLabel(s)}
                  </option>
                ))}
              </select>
            </label>
            <label>
              Priority
              <select name="priority" defaultValue={filters.priority}>
                <option value="">All priorities</option>
                {PRIORITIES.map((p) => (
                  <option key={p} value={p}>
                    {displayLabel(p)}
                  </option>
                ))}
              </select>
            </label>
            <button type="submit">Apply filters</button>
            <Link href="/admin/feedback">Clear filters</Link>
          </form>
          {notice && <p role="status">{notice}</p>}
          {error || count === null ? (
            <p role="alert">Feedback could not be loaded. Refresh to retry.</p>
          ) : (
            <>
              <p>
                {count} matching submissions · Page {filters.page}
              </p>
              {!data?.length && <p>No submissions on this page.</p>}
              {data?.map((row) => (
                <article key={row.id} className="feedback-entry">
                  <div className="feedback-entry-header">
                    <h2>{row.title}</h2>
                    <div className="feedback-entry-tags">
                      <span>
                        {CATEGORY_LABELS[row.category as keyof typeof CATEGORY_LABELS]}
                      </span>
                      <span>Status: {displayLabel(row.status)}</span>
                      <span>Priority: {displayLabel(row.priority)}</span>
                    </div>
                  </div>
                  <p className="feedback-meta">
                    {new Date(row.created_at)
                      .toISOString()
                      .replace("T", " ")
                      .slice(0, 16)}{" "}
                    UTC ·{" "}
                    {row.submitted_as_account
                      ? row.user_id
                        ? "Signed-in account"
                        : "Deleted account"
                      : "Guest"}
                  </p>
                  <p className="feedback-message">{row.message}</p>
                  <form
                    action={updateFeedback}
                    className="feedback-triage"
                    aria-label="Update feedback"
                  >
                    <input type="hidden" name="id" value={row.id} />
                    <label>
                      Status
                      <select name="status" defaultValue={row.status}>
                        {STATUSES.map((s) => (
                          <option key={s} value={s}>
                            {displayLabel(s)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <label>
                      Priority
                      <select name="priority" defaultValue={row.priority}>
                        {PRIORITIES.map((p) => (
                          <option key={p} value={p}>
                            {displayLabel(p)}
                          </option>
                        ))}
                      </select>
                    </label>
                    <button type="submit">Save changes</button>
                  </form>
                  <details>
                    <summary>Remove submission</summary>
                    <form
                      action={removeFeedback}
                      className="feedback-triage"
                      aria-label="Permanently remove feedback"
                    >
                      <input type="hidden" name="id" value={row.id} />
                      <label>
                        Type DELETE to confirm permanent removal
                        <input name="confirm" required autoComplete="off" />
                      </label>
                      <button type="submit">Delete feedback</button>
                    </form>
                  </details>
                </article>
              ))}
              <nav className="feedback-pagination" aria-label="Feedback pages">
                {filters.page > 1 && (
                  <Link href={href(filters.page - 1)}>Previous page</Link>
                )}
                {offset + PAGE_SIZE < count && filters.page < 1000 && (
                  <Link href={href(filters.page + 1)}>Next page</Link>
                )}
              </nav>
            </>
          )}
        </section>
      </main>
    </>
  );
}
