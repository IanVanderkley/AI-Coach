import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";

const directory = new URL("../supabase/migrations/", import.meta.url);
const names = readdirSync(directory).filter((name) =>
  name.endsWith("_batch30c1_event_engine.sql"),
);
assert.equal(names.length, 1);
const sql = readFileSync(new URL(names[0], directory), "utf8");

test("event attempts are isolated and private", () => {
  assert.match(
    sql,
    /alter table public\.competition_attempts enable row level security;/,
  );
  assert.match(
    sql,
    /revoke all on public\.competition_attempts from public, anon, authenticated, service_role;/,
  );
  assert.match(sql, /unique \(participant_id, attempt_no\)/);
  assert.match(sql, /where status = 'active';/);
  assert.doesNotMatch(sql, /public\.(ranked_|practice_)/);
});

test("start checks event state and serializes the attempt limit", () => {
  assert.match(sql, /where id = 'emergex-2026' for update;/);
  assert.match(sql, /if v_open is distinct from true then/);
  assert.match(sql, /if v_used >= v_limit then/);
  assert.match(sql, /attempt_no between 1 and 3/);
});

test("move processing checks revision, owns hidden mines and records server timing", () => {
  assert.match(sql, /where id = p_id for update;/);
  assert.match(sql, /a\.revision <> p_revision/);
  assert.match(sql, /a\.started_at := v_now;/);
  assert.match(sql, /v_now := clock_timestamp\(\);/);
  assert.match(sql, /cardinality\(a\.revealed\) = 71/);
  const projection = sql.slice(
    sql.indexOf("create function public.competition_visible_attempt"),
    sql.indexOf("create function public.start_competition_attempt"),
  );
  assert.doesNotMatch(projection, /'mines'\s*,/);
});
