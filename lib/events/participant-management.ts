import { bestStationTime, parseStationAttempts } from "./local-station.ts";
import type { LocalAttemptReceipt } from "./local-attempts.ts";

export const PAGE_SIZE = 25;
export const FILTERS = [
  "all",
  "unstarted",
  "in-progress",
  "completed",
  "online-only",
] as const;
export type ParticipantFilter = (typeof FILTERS)[number];
export type ParticipantQuery = { q: string; filter: ParticipantFilter; page: number };
export type ManagedParticipant = {
  id: string;
  displayName: string;
  registeredAt: string;
  status: Exclude<ParticipantFilter, "all">;
  attempts: LocalAttemptReceipt[];
  remaining: number | null;
  bestMs: number | null;
};

export function parseParticipantQuery(params: Record<string, unknown>): ParticipantQuery {
  const q =
    typeof params.q === "string" ? Array.from(params.q.trim()).slice(0, 80).join("") : "";
  const filter = FILTERS.find((value) => value === params.filter) ?? "all";
  const page =
    typeof params.page === "string" && /^\d{1,6}$/.test(params.page)
      ? Math.max(1, Number(params.page))
      : 1;
  return { q, filter, page };
}

export function parseManagedParticipant(value: unknown): ManagedParticipant | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  if (
    typeof row.id !== "string" ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(row.id) ||
    typeof row.first_name !== "string" ||
    !row.first_name.trim() ||
    [...row.first_name].length > 40 ||
    typeof row.last_initial !== "string" ||
    [...row.last_initial].length !== 1 ||
    typeof row.registered_at !== "string" ||
    !Number.isFinite(Date.parse(row.registered_at)) ||
    ![null, "supervised_local", "online_verified"].includes(
      row.gameplay_mode as string | null,
    ) ||
    !Array.isArray(row.competition_local_attempts) ||
    row.competition_local_attempts.length > 3
  )
    return null;
  // Embedded relation ordering is not guaranteed. Validate all slots after sorting.
  const records: unknown[] = row.competition_local_attempts;
  if (
    records.some(
      (record) => !record || typeof record !== "object" || Array.isArray(record),
    )
  )
    return null;
  const ordered = [...records].sort(
    (a, b) =>
      Number((a as Record<string, unknown>).attempt_no) -
      Number((b as Record<string, unknown>).attempt_no),
  );
  const attempts = parseStationAttempts(ordered, row.id);
  if (!attempts || (attempts.length && row.gameplay_mode !== "supervised_local"))
    return null;
  const online = row.gameplay_mode === "online_verified";
  const status = online
    ? "online-only"
    : attempts.length === 0
      ? "unstarted"
      : attempts.length === 3 && attempts.every((a) => a.status !== "active")
        ? "completed"
        : "in-progress";
  return {
    id: row.id,
    displayName: `${row.first_name} ${row.last_initial}.`,
    registeredAt: row.registered_at,
    status,
    attempts,
    remaining: online ? null : 3 - attempts.length,
    bestMs: bestStationTime(attempts),
  };
}

function normalizeName(value: string) {
  return value
    .normalize("NFKC")
    .toLowerCase()
    .replace(/\./g, "")
    .replace(/\s+/g, " ")
    .trim();
}

export function paginateParticipants(
  participants: ManagedParticipant[],
  query: ParticipantQuery,
) {
  const needle = normalizeName(query.q);
  const matches = participants
    .filter(
      (p) =>
        (query.filter === "all" || p.status === query.filter) &&
        normalizeName(p.displayName).includes(needle),
    )
    .sort(
      (a, b) =>
        Date.parse(b.registeredAt) - Date.parse(a.registeredAt) ||
        (a.id < b.id ? -1 : a.id > b.id ? 1 : 0),
    );
  const pageCount = Math.max(1, Math.ceil(matches.length / PAGE_SIZE));
  const page = Math.min(query.page, pageCount);
  return {
    participants: matches.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE),
    total: participants.length,
    matched: matches.length,
    page,
    pageCount,
  };
}

export function participantPageHref(query: ParticipantQuery, page: number): string {
  const params = new URLSearchParams();
  if (query.q) params.set("q", query.q);
  if (query.filter !== "all") params.set("filter", query.filter);
  if (page > 1) params.set("page", String(page));
  const suffix = params.toString();
  return `/admin/event/participants${suffix ? `?${suffix}` : ""}`;
}
