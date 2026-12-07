import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  parseLeaderboardParticipant,
  rankLeaderboard,
  formatLeaderboardTime,
} from "../lib/events/local-leaderboard.ts";
const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const row = (n, scores) => ({
  id: id(n),
  first_name: "Test",
  last_initial: "A",
  competition_local_attempts: scores.map((duration_ms) => ({
    status: "won",
    duration_ms,
  })),
});
const clear = (n, scores) => parseLeaderboardParticipant(row(n, scores));
test("best supervised clear is selected, including zero", () => {
  assert.deepEqual(clear(1, [13000, 12001, 15000]), {
    id: id(1),
    displayName: "Test A.",
    durationMs: 12001,
  });
  assert.equal(clear(2, [0, 10]).durationMs, 0);
});
test("malformed or non-winning records fail closed", () => {
  for (const scores of [[], [-1], [1.2], [null], ["12"], [2147483648], [1, 2, 3, 4]])
    assert.equal(clear(1, scores), null);
  assert.equal(
    parseLeaderboardParticipant({
      ...row(1, [10]),
      competition_local_attempts: [{ status: "lost", duration_ms: null }],
    }),
    null,
  );
});
test("ranks use exact milliseconds, shared ties and separate identities", () => {
  const result = rankLeaderboard([
    clear(3, [1001]),
    clear(2, [1000]),
    clear(1, [1000]),
    clear(2, [2000]),
  ]);
  assert.equal(result.rankedCount, 3);
  assert.deepEqual(
    result.entries.map((e) => [e.rank, e.durationMs]),
    [
      [1, 1000],
      [1, 1000],
      [3, 1001],
    ],
  );
  assert.deepEqual(Object.keys(result.entries[0]).sort(), [
    "displayName",
    "durationMs",
    "rank",
  ]);
});
test("all cutoff ties included, empty leaderboard supported", () => {
  const input = Array.from({ length: 12 }, (_, i) => clear(i + 1, [Math.min(i, 9)]));
  assert.equal(rankLeaderboard(input).entries.length, 12);
  assert.equal(rankLeaderboard([...input, clear(20, [99])]).entries.length, 12);
  assert.deepEqual(rankLeaderboard([]), { entries: [], rankedCount: 0 });
});
test("display preserves milliseconds", () => {
  assert.equal(formatLeaderboardTime(14199), "00:14.199");
  assert.equal(formatLeaderboardTime(61001), "01:01.001");
});
test("page and API independently authorize; query scoped to consented supervised wins", () => {
  const page = readFileSync("app/admin/event/leaderboard/page.tsx", "utf8");
  const api = readFileSync("app/api/admin/event/leaderboard/route.ts", "utf8");
  const loader = readFileSync("lib/events/local-leaderboard-server.ts", "utf8");
  assert.match(page, /await getVerifiedAdministrator\(\)/);
  assert.ok(
    api.indexOf("await getVerifiedAdministrator()") <
      api.indexOf("await loadLocalLeaderboard()"),
  );
  assert.match(api, /private, no-store/);
  assert.match(loader, /\.eq\("event_id", EVENT_ID\)/);
  assert.match(loader, /\.eq\("gameplay_mode", "supervised_local"\)/);
  assert.match(loader, /\.not\("leaderboard_consent_at", "is", null\)/);
  assert.match(loader, /\.eq\("competition_local_attempts.status", "won"\)/);
  assert.match(loader, /\.gt\("id", cursor\)/);
  assert.doesNotMatch(loader, /competition_participant_contacts|\.select\("\*"\)/);
});
test("polling retains scores on temporary errors and clears them on access denial", () => {
  const source = readFileSync("app/admin/event/leaderboard/display.tsx", "utf8");
  assert.match(source, /setSnapshot\(null\)/);
  assert.match(source, /setStatus\("denied"\)/);
  assert.match(source, /setStatus\("stale"\)/);
  assert.match(source, /setTimeout\(refresh, 5000\)/);
  assert.match(source, /request\?\.abort\(\)/);
});
