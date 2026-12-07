export const CATEGORIES = ["bug", "feature", "coaching", "general"] as const;
export const STATUSES = ["new", "reviewing", "planned", "resolved", "dismissed"] as const;
export const PRIORITIES = ["low", "medium", "high", "critical"] as const;
export const CATEGORY_LABELS: Record<(typeof CATEGORIES)[number], string> = {
  bug: "Bug report",
  feature: "Feature request",
  coaching: "Coaching feedback",
  general: "General feedback",
};
export const TITLE_LIMIT = 100;
export const MESSAGE_LIMIT = 2000;
export const PAGE_SIZE = 25;
export type FeedbackInput = {
  category: (typeof CATEGORIES)[number];
  title: string;
  message: string;
};
function member<T extends string>(values: readonly T[], value: unknown): value is T {
  return typeof value === "string" && values.includes(value as T);
}
export function parseFeedback(value: unknown): FeedbackInput | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const v = value as Record<string, unknown>;
  if (
    Object.keys(v).length !== 3 ||
    !Object.hasOwn(v, "category") ||
    !Object.hasOwn(v, "title") ||
    !Object.hasOwn(v, "message") ||
    !member(CATEGORIES, v.category) ||
    typeof v.title !== "string" ||
    typeof v.message !== "string"
  )
    return null;
  const title = v.title.trim(),
    message = v.message.trim();
  if (
    title.length < 3 ||
    title.length > TITLE_LIMIT ||
    message.length < 10 ||
    message.length > MESSAGE_LIMIT ||
    /[\u0000-\u001f\u007f]/.test(title) ||
    /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/.test(message)
  )
    return null;
  return { category: v.category, title, message };
}
export function parseTriage(id: unknown, status: unknown, priority: unknown) {
  if (
    typeof id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id) ||
    !member(STATUSES, status) ||
    !member(PRIORITIES, priority)
  )
    return null;
  return { id, status, priority };
}
export function parseInboxQuery(input: Record<string, unknown>) {
  const search =
    typeof input.q === "string"
      ? input.q
          .trim()
          .slice(0, 80)
          .replace(/[\u0000-\u001f\u007f]/g, "")
      : "";
  const page =
    typeof input.page === "string" && /^[1-9]\d{0,3}$/.test(input.page)
      ? Math.min(1000, Number(input.page))
      : 1;
  return {
    search,
    page,
    category: member(CATEGORIES, input.category) ? input.category : "",
    status: member(STATUSES, input.status) ? input.status : "",
    priority: member(PRIORITIES, input.priority) ? input.priority : "",
  };
}
/** Escape SQL LIKE wildcards; PostgREST also treats * as a wildcard. */
export function feedbackSearchPattern(search: string) {
  return `%${search.replace(/[\\%_]/g, "\\$&")}%`;
}
