import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  parseManagedParticipant,
  parseParticipantQuery,
  paginateParticipants,
  participantPageHref,
} from "../lib/events/participant-management.ts";

const id = (n) => `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`;
const attempt = (n, no, status, duration_ms = null) => ({
  id: id(n * 10 + no + 1000),
  participant_id: id(n),
  attempt_no: no,
  status,
  duration_ms,
});
const row = (n, attempts = [], mode = attempts.length ? "supervised_local" : null) => ({
  id: id(n),
  first_name: "Élodie",
  last_initial: "B",
  registered_at: "2026-12-06T20:00:00Z",
  gameplay_mode: mode,
  competition_local_attempts: attempts,
});
const person = (...args) => parseManagedParticipant(row(...args));
const all = parseParticipantQuery({});

test("query parsing rejects unsupported filters and invalid page numbers", () => {
  assert.deepEqual(all, { q: "", filter: "all", page: 1 });
  assert.deepEqual(
    parseParticipantQuery({ q: "  Élodie B.  ", filter: "completed", page: "2" }),
    { q: "Élodie B.", filter: "completed", page: 2 },
  );
  assert.deepEqual(parseParticipantQuery({ q: ["x"], filter: "fake", page: "-1" }), all);
  assert.equal(parseParticipantQuery({ q: "x".repeat(100) }).q.length, 80);
});
test("unstarted and online-only registrations have distinct capacity", () => {
  assert.equal(person(1).status, "unstarted");
  assert.equal(person(1).remaining, 3);
  assert.equal(person(2, [], "online_verified").status, "online-only");
  assert.equal(person(2, [], "online_verified").remaining, null);
});
test("history sorts slots and only confirmed wins determine best time", () => {
  const p = person(1, [attempt(1, 2, "won", 0), attempt(1, 1, "won", 100)]);
  assert.equal(p.status, "in-progress");
  assert.equal(p.remaining, 1);
  assert.equal(p.bestMs, 0);
  assert.deepEqual(
    p.attempts.map((a) => a.attemptNo),
    [1, 2],
  );
  assert.equal(person(1, [attempt(1, 1, "lost")]).bestMs, null);
});
test("third active attempt is not completed; terminal attempts exhaust slots", () => {
  const first = [attempt(1, 1, "lost"), attempt(1, 2, "abandoned")];
  assert.equal(person(1, [...first, attempt(1, 3, "active")]).status, "in-progress");
  assert.equal(person(1, [...first, attempt(1, 3, "won", 1234)]).status, "completed");
  assert.equal(person(1, [...first, attempt(1, 3, "active")]).remaining, 0);
});
test("invalid mode, ownership or attempt sequence fails closed", () => {
  for (const invalid of [
    null,
    { ...row(1), registered_at: "bad" },
    row(1, [attempt(2, 1, "lost")]),
    row(1, [attempt(1, 2, "lost")]),
    row(1, [attempt(1, 1, "lost")], "online_verified"),
    row(1, [null]),
    row(1, [attempt(1, 1, "active"), attempt(1, 2, "lost")]),
  ])
    assert.equal(parseManagedParticipant(invalid), null);
});
test("filtering precedes pagination, preserves duplicate names and clamps page", () => {
  const people = Array.from({ length: 31 }, (_, i) => person(i + 1));
  people.push(person(32, [attempt(32, 1, "won", 12000)]));
  const data = paginateParticipants(people, {
    q: "ÉLODIE B.",
    filter: "unstarted",
    page: 2,
  });
  assert.equal(data.matched, 31);
  assert.equal(data.total, 32);
  assert.equal(data.participants.length, 6);
  assert.equal(data.participants[0].id, id(26));
  assert.equal(paginateParticipants(people, { ...all, page: 100 }).page, 2);
  assert.equal(paginateParticipants(people, { ...all, q: "nobody" }).matched, 0);
  assert.equal(
    participantPageHref({ q: "A & B", filter: "completed", page: 1 }, 2),
    "/admin/event/participants?q=A+%26+B&filter=completed&page=2",
  );
});
test("page independently authorizes before read-only event scoped query", () => {
  const page = readFileSync("app/admin/event/participants/page.tsx", "utf8");
  const loader = readFileSync("lib/events/participant-management-server.ts", "utf8");
  assert.ok(
    page.indexOf("await getVerifiedAdministrator()") <
      page.indexOf("await loadManagedParticipants(query)"),
  );
  assert.match(loader, /import "server-only"/);
  assert.match(loader, /\.eq\("event_id", EVENT_ID\)/);
  assert.match(loader, /\.gt\("id", cursor\)/);
  assert.doesNotMatch(
    loader,
    /competition_participant_contacts|!inner|\.(?:insert|update|delete|rpc)\(/,
  );
});
