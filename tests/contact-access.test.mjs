import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import {
  parseContactParticipantId,
  parseContactRow,
} from "../lib/events/contact-access.ts";

const id = "abcdef00-0000-4000-8000-000000000001";
test("contact IDs are normalized and malformed input is rejected", () => {
  assert.equal(parseContactParticipantId(id.toUpperCase()), id);
  for (const input of [null, {}, 1, [id], `${id} `, "bad"])
    assert.equal(parseContactParticipantId(input), null);
});
test("contact projection returns email only and distinguishes absent records", () => {
  assert.deepEqual(parseContactRow(null), { status: "missing" });
  assert.deepEqual(parseContactRow({ email: "test@example.com", participant_id: id }), {
    status: "found",
    email: "test@example.com",
  });
});
test("malformed contact records fail closed", () => {
  for (const input of [
    undefined,
    [],
    {},
    { email: "bad" },
    { email: "a\nb@example.com" },
    { email: "x".repeat(255) + "@example.com" },
  ])
    assert.deepEqual(parseContactRow(input), { status: "unavailable" });
});
test("contact action authorizes before querying and checks event membership", () => {
  const action = readFileSync("app/admin/event/participants/contact-actions.ts", "utf8");
  assert.match(action, /"use server"/);
  assert.ok(
    action.indexOf("await getVerifiedAdministrator()") <
      action.indexOf("const admin = createAdminClient()"),
  );
  assert.ok(
    action.indexOf('.eq("event_id", EVENT_ID)') <
      action.indexOf('.from("competition_participant_contacts")'),
  );
  assert.match(action, /participant\.data\?\.id !== participantId/);
  assert.match(action, /\.select\("email"\)/);
  assert.match(action, /\.eq\("participant_id", participantId\)/);
  assert.doesNotMatch(action, /console\.|\.(?:insert|update|delete)\(/);
});
test("contact is fetched only through the explicit client reveal control", () => {
  const control = readFileSync(
    "app/admin/event/participants/contact-control.tsx",
    "utf8",
  );
  const page = readFileSync("app/admin/event/participants/page.tsx", "utf8");
  assert.match(page, /<ContactControl participantId=\{participant.id\}/);
  assert.match(control, /onClick=\{\(\) => void reveal\(\)\}/);
  assert.match(control, /await revealParticipantContact\(participantId\)/);
  assert.doesNotMatch(control, /useEffect|localStorage|sessionStorage/);
  assert.doesNotMatch(
    page,
    /competition_participant_contacts|await revealParticipantContact/,
  );
});
