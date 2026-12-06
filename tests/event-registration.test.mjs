import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import { parseRegistration } from "../lib/events/registration.ts";

function form(overrides = {}) {
  const fields = {
    registrationId: "12345678-1234-4234-8234-123456789abc",
    firstName: "  Anne-Marie  ",
    lastInitial: "s.",
    email: "",
    consent: "on",
    ...overrides,
  };
  const data = new FormData();
  for (const [key, value] of Object.entries(fields))
    if (value !== null) data.set(key, value);
  return data;
}

test("valid registration normalizes names and permits missing email", () => {
  assert.deepEqual(parseRegistration(form()), {
    id: "12345678-1234-4234-8234-123456789abc",
    firstName: "Anne-Marie",
    lastInitial: "S",
    email: null,
  });
  assert.equal(
    parseRegistration(form({ firstName: "Élodie", email: " person@example.com " })).email,
    "person@example.com",
  );
});

test("invalid fields and missing consent are rejected", () => {
  for (const fields of [
    { firstName: "" },
    { firstName: "<script>" },
    { firstName: "A".repeat(41) },
    { lastInitial: "AB" },
    { lastInitial: "1" },
    { email: "invalid" },
    { email: "a@b.com\nX" },
    { registrationId: "bad" },
    { consent: null },
  ]) {
    assert.equal(parseRegistration(form(fields)), null, JSON.stringify(fields));
  }
});

test("administrator authorization precedes event data and mutations", () => {
  const page = readFileSync(
    new URL("../app/admin/event/page.tsx", import.meta.url),
    "utf8",
  );
  const actions = readFileSync(
    new URL("../app/admin/event/actions.ts", import.meta.url),
    "utf8",
  );
  assert.match(page, /if \(!\(await getVerifiedAdministrator/);
  assert.ok(
    page.indexOf("if (!(await getVerifiedAdministrator") <
      page.indexOf("const data = await loadEvent()"),
  );
  for (const name of ["changeEventStatus", "registerParticipant"]) {
    assert.match(
      actions,
      new RegExp(
        `export async function ${name}\\(form: FormData\\) \\{\\s+await requireAdministrator\\(\\);`,
      ),
    );
  }
  assert.doesNotMatch(page, /competition_participant_contacts/);
});

test("migration restricts event tables and registration RPC", () => {
  const migrationDirectory = new URL("../supabase/migrations/", import.meta.url);
  const names = readdirSync(migrationDirectory).filter((name) =>
    name.endsWith("_batch30b_event_registration.sql"),
  );
  assert.equal(names.length, 1);
  const sql = readFileSync(new URL(names[0], migrationDirectory), "utf8");
  for (const table of [
    "competition_events",
    "competition_participants",
    "competition_participant_contacts",
  ]) {
    assert.ok(sql.includes(`alter table public.${table} enable row level security;`));
  }
  assert.match(sql, /from public, anon, authenticated, service_role;/);
  assert.match(sql, /language plpgsql security invoker/);
  assert.match(sql, /for update;/);
  assert.match(sql, /on conflict \(id\) do nothing;/);
  assert.match(
    sql,
    /grant execute on function public\.register_competition_participant\(uuid, text, text, text, boolean\)\s+to service_role;/,
  );
});
