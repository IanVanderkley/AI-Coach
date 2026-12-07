import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  bestStationTime,
  parseStationAttempts,
  pendingResultKey,
  readPendingResult,
} from "../lib/events/local-station.ts";

const p = "11111111-1111-4111-8111-111111111111";
const a = "22222222-2222-4222-8222-222222222222";
const b = "33333333-3333-4333-8333-333333333333";
const c = "44444444-4444-4444-8444-444444444444";
const row = (id, attempt_no, status, duration_ms = null) => ({
  id,
  participant_id: p,
  attempt_no,
  status,
  duration_ms,
});

test("station snapshots accept only contiguous scoped slots with active last", () => {
  const records = [row(a, 1, "won", 12000), row(b, 2, "lost"), row(c, 3, "active")];
  assert.equal(parseStationAttempts(records, p)?.length, 3);
  assert.deepEqual(parseStationAttempts([], p), []);
  for (const invalid of [
    null,
    [row(a, 2, "won", 1)],
    [row(a, 1, "active"), row(b, 2, "lost")],
    [row(a, 1, "lost"), row(a, 2, "active")],
    [row(a, 1, "won")],
    [row(a, 1, "lost", 1)],
    [{ ...records[0], participant_id: b }],
    [row("invalid", 1, "active")],
    [...records, row(a, 4, "lost")],
  ])
    assert.equal(parseStationAttempts(invalid, p), null);
});

test("best saved score uses only completed wins including legitimate zero", () => {
  assert.equal(
    bestStationTime(parseStationAttempts([row(a, 1, "lost"), row(b, 2, "active")], p)),
    null,
  );
  assert.equal(
    bestStationTime(
      parseStationAttempts(
        [row(a, 1, "won", 12000), row(b, 2, "won", 11000), row(c, 3, "lost")],
        p,
      ),
    ),
    11000,
  );
  assert.equal(bestStationTime(parseStationAttempts([row(a, 1, "won", 0)], p)), 0);
});

test("pending result retry is exact, scoped and fails closed on corrupt storage", () => {
  const attempt = parseStationAttempts([row(a, 1, "active")], p)[0];
  const result = { participantId: p, attemptId: a, status: "won", durationMs: 1234 };
  const key = pendingResultKey(p, a);
  assert.deepEqual(
    readPendingResult(
      { getItem: (k) => (k === key ? JSON.stringify(result) : null) },
      attempt,
    ),
    result,
  );
  for (const raw of [
    "{",
    null,
    JSON.stringify({ ...result, attemptId: b }),
    JSON.stringify({ ...result, participantId: b }),
    JSON.stringify({ ...result, durationMs: -1 }),
  ])
    assert.equal(readPendingResult({ getItem: () => raw }, attempt), null);
  assert.equal(
    readPendingResult(
      {
        getItem: () => {
          throw Error("blocked");
        },
      },
      attempt,
    ),
    null,
  );
});

test("station route authorizes before privileged reads and projects only event-scoped fields", () => {
  const page = readFileSync("app/admin/event/play/[participantId]/page.tsx", "utf8");
  const loader = readFileSync("lib/events/local-station-server.ts", "utf8");
  assert.ok(
    page.indexOf("await getVerifiedAdministrator()") <
      page.indexOf("await loadLocalStation("),
  );
  assert.match(loader, /import "server-only"/);
  assert.match(loader, /\.eq\("event_id", EVENT_ID\)/);
  assert.match(loader, /\.from\("competition_local_attempts"\)/);
  assert.doesNotMatch(loader, /competition_participant_contacts|\.select\("\*"\)/);
});

test("station mounts only after reservation and keeps failed submissions retryable", () => {
  const source = readFileSync("app/admin/event/play/[participantId]/station.tsx", "utf8");
  assert.match(source, /useState<string \| null>\(null\)/);
  assert.ok(
    source.indexOf("await reserveLocalAttempt(request)") <
      source.indexOf("setBoardId(result.attempt.id)"),
  );
  assert.equal([...source.matchAll(/setBoardId\(result\.attempt\.id\)/g)].length, 1);
  assert.match(source, /key=\{boardId\}/);
  assert.match(source, /settings=\{DIFFICULTY_SETTINGS.beginner\}/);
  assert.match(source, /requestRef.current \?\?/);
  assert.ok(
    source.indexOf("sessionStorage.setItem") <
      source.indexOf("await finishLocalAttempt(result)"),
  );
  assert.match(source, /if \(!response.ok\)/);
  assert.match(source, /Staff: forfeit interrupted attempt/);
  assert.doesNotMatch(
    source,
    /move_competition_attempt|practiceRepository|saveLastGame|fetch\(/,
  );
});
