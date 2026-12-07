import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import {
  parseLocalReservation,
  parseLocalFinish,
  parseLocalAttemptReceipt,
} from "../lib/events/local-attempts.ts";

const participantId = "11111111-1111-4111-8111-111111111111";
const id = "22222222-2222-4222-8222-222222222222";
const other = "33333333-3333-4333-8333-333333333333";
const reservation = { participantId, requestId: id, previousAttemptNo: 0 };
const finish = { participantId, attemptId: id, status: "won", durationMs: 12345 };
const receipt = {
  id,
  participantId,
  attemptNo: 1,
  status: "won",
  durationMs: 12345,
  scoreSource: "supervised_local",
};

test("supervised reservations require IDs and an observed attempt count", () => {
  assert.deepEqual(parseLocalReservation(reservation), reservation);
  assert.deepEqual(parseLocalReservation({ ...reservation, previousAttemptNo: 2 }), {
    ...reservation,
    previousAttemptNo: 2,
  });
  for (const input of [
    null,
    {},
    { ...reservation, requestId: "bad" },
    ...[-1, 3, 0.5, "0", null].map((previousAttemptNo) => ({
      ...reservation,
      previousAttemptNo,
    })),
  ]) {
    assert.equal(parseLocalReservation(input), null);
  }
});

test("only completed wins receive bounded integer millisecond scores", () => {
  assert.deepEqual(parseLocalFinish(finish), finish);
  for (const status of ["lost", "abandoned"]) {
    assert.deepEqual(parseLocalFinish({ ...finish, status, durationMs: null }), {
      ...finish,
      status,
      durationMs: null,
    });
    assert.equal(parseLocalFinish({ ...finish, status }), null);
  }
  for (const durationMs of [-1, 0.1, NaN, Infinity, 2147483648, "12", null])
    assert.equal(parseLocalFinish({ ...finish, durationMs }), null);
  assert.equal(parseLocalFinish({ ...finish, status: "active" }), null);
  assert.equal(parseLocalFinish({ ...finish, attemptId: "bad" }), null);
  assert.equal(parseLocalFinish({ ...finish, durationMs: 0 })?.durationMs, 0);
});

test("receipts are scoped and never mislabel a supervised result as verified", () => {
  assert.deepEqual(
    parseLocalAttemptReceipt(
      { ...receipt, mines: [1], email: "secret" },
      participantId,
      id,
    ),
    receipt,
  );
  assert.equal(parseLocalAttemptReceipt(receipt, other, id), null);
  assert.equal(parseLocalAttemptReceipt(receipt, participantId, other), null);
  for (const changes of [
    { scoreSource: "online_verified" },
    { attemptNo: 4 },
    { status: "lost" },
    { durationMs: -1 },
    { status: "active" },
  ])
    assert.equal(
      parseLocalAttemptReceipt({ ...receipt, ...changes }, participantId, id),
      null,
    );
  assert.equal(
    parseLocalAttemptReceipt(
      { ...receipt, status: "active", durationMs: null },
      participantId,
      id,
    )?.status,
    "active",
  );
});

test("server actions independently authorize and check returned receipts", () => {
  const source = readFileSync("app/admin/event/local-attempt-actions.ts", "utf8");
  assert.equal([...source.matchAll(/await getVerifiedAdministrator\(\)/g)].length, 2);
  assert.match(source, /rpc\(\s*"reserve_local_competition_attempt"/);
  assert.match(source, /rpc\(\s*"finish_local_competition_attempt"/);
  assert.match(source, /attempt\.attemptNo !== request\.previousAttemptNo \+ 1/);
  assert.match(source, /attempt\.durationMs !== request\.durationMs/);
  assert.doesNotMatch(
    source,
    /competition_participant_contacts|move_competition_attempt/,
  );
});

test("supervised SQL keeps private storage, mode claims and transactional attempt guards", () => {
  const files = readdirSync("supabase/migrations").filter((name) =>
    /^\d{14}_batch30c3b_local_attempts\.sql$/.test(name),
  );
  assert.equal(files.length, 1);
  const sql = readFileSync(`supabase/migrations/${files[0]}`, "utf8");
  assert.match(
    sql,
    /alter table public\.competition_local_attempts enable row level security/,
  );
  assert.match(sql, /unique \(participant_id, attempt_no\)/);
  assert.match(sql, /where status = 'active'/);
  assert.match(sql, /gameplay_mode is null or gameplay_mode = v_mode/);
  assert.match(
    sql,
    /on public\.competition_attempts for each row execute function public\.claim_competition_gameplay_mode/,
  );
  assert.match(sql, /v_used <> p_previous_attempt_no or v_used >= v_limit/);
  assert.match(sql, /for update of attempt/);
  assert.match(sql, /a\.duration_ms is distinct from p_duration_ms/);
  assert.match(sql, /from public, anon, authenticated, service_role/);
  assert.doesNotMatch(sql, /security definer/i);
});
