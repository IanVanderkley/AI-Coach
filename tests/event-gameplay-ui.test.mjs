import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parseEventMove,
  parseVisibleAttempt,
  formatEventTime,
} from "../lib/events/gameplay.ts";
const id = "11111111-1111-4111-8111-111111111111";
const participantId = "22222222-2222-4222-8222-222222222222";
const valid = {
  id,
  participantId,
  attemptNo: 1,
  status: "active",
  revision: 1,
  startedAt: "2026-12-06T12:00:00Z",
  durationMs: null,
  flagged: [1],
  revealed: [{ index: 2, adjacentMines: 1 }],
};
test("event move inputs are constrained", () => {
  assert.deepEqual(parseEventMove({ id, revision: 0, action: "reveal", cell: 80 }), {
    id,
    revision: 0,
    action: "reveal",
    cell: 80,
  });
  for (const value of [
    null,
    { id, revision: -1, action: "flag", cell: 0 },
    { id, revision: 0, action: "reveal", cell: 81 },
    { id, revision: 0, action: "abandon", cell: 0 },
    { id, revision: 0, action: "win", cell: 0 },
  ])
    assert.equal(parseEventMove(value), null);
});
test("visible projection drops secrets and rejects malformed or wrong-participant state", () => {
  assert.deepEqual(
    parseVisibleAttempt(
      { ...valid, mines: [0], revealed: [{ ...valid.revealed[0], secret: true }] },
      participantId,
    ),
    valid,
  );
  assert.equal(parseVisibleAttempt(valid, id), null);
  assert.equal(parseVisibleAttempt({ ...valid, flagged: [2] }, participantId), null);
  assert.equal(
    parseVisibleAttempt({ ...valid, status: "won", durationMs: 12 }, participantId),
    null,
  );
  assert.equal(parseVisibleAttempt({ ...valid, revision: 1.5 }, participantId), null);
});
test("display time formats centiseconds without rounding up", () => {
  assert.equal(formatEventTime(62349), "01:02.34");
  assert.equal(formatEventTime(-10), "00:00.00");
});
test("server actions independently authorize and scope gameplay", () => {
  const actions = readFileSync(
    new URL("../app/admin/event/play/[participantId]/actions.ts", import.meta.url),
    "utf8",
  );
  assert.equal([...actions.matchAll(/await getVerifiedAdministrator\(\)/g)].length, 2);
  assert.match(actions, /\.eq\("participant_id", participantId\)/);
  assert.match(actions, /\.eq\("competition_participants.event_id", EVENT_ID\)/);
  assert.match(actions, /eventAttemptRequestId\(participantId, previousAttemptNo \+ 1\)/);
  const server = readFileSync(
    new URL("../lib/events/gameplay-server.ts", import.meta.url),
    "utf8",
  );
  assert.match(server, /import "server-only"/);
  assert.match(server, /\.eq\("event_id", EVENT_ID\)/);
  assert.doesNotMatch(server, /\.select\("\*"\)|competition_participant_contacts/);
});
