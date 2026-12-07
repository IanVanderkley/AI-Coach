import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import test from "node:test";
import { isInappropriateName } from "../lib/events/name-moderation.ts";
import { parseRegistration } from "../lib/events/registration.ts";

function form(name, initial = "A") {
  const data = new FormData();
  for (const [key, value] of Object.entries({
    registrationId: "12345678-1234-4234-8234-123456789abc",
    firstName: name,
    lastInitial: initial,
    email: "",
    consent: "on",
  }))
    data.set(key, value);
  return data;
}
test("explicit names and common evasion are rejected", () => {
  for (const name of [
    "FuCk",
    "f-u-c-k",
    "f ú c k",
    "fucк",
    "ＳＨＩＴ",
    "shithead",
    "f u c k you",
    "bitch",
    "faggot",
    "nigger",
  ]) {
    assert.equal(isInappropriateName(name), true, name);
    assert.equal(parseRegistration(form(name)), null, name);
  }
  assert.equal(parseRegistration(form("fuc", "K")), null);
  assert.equal(parseRegistration(form("sh1t")), null);
});
test("legitimate names and Unicode spellings remain valid", () => {
  for (const name of [
    "Anne-Marie",
    "Élodie",
    "Assaf",
    "Scunthorpe",
    "Dick",
    "O’Connor",
    "李",
    "Иван",
  ])
    assert.ok(parseRegistration(form(name)), name);
});
test("destructive actions independently verify admin before RPC and require confirmation", () => {
  const source = readFileSync(
    "app/admin/event/participants/moderation-actions.ts",
    "utf8",
  );
  for (const name of ["removeParticipant", "clearEventContacts"])
    assert.match(
      source,
      new RegExp(
        `export async function ${name}\\(form: FormData\\) \\{\\s+await requireAdministrator\\(\\);`,
      ),
    );
  assert.match(source, /await getVerifiedAdministrator/);
  assert.match(source, /parseContactParticipantId/);
  assert.match(source, /!== "REMOVE"/);
  assert.match(source, /!== "DELETE CONTACTS"/);
});
test("new migration scopes removal and cleanup and restricts execution", () => {
  const matches = readdirSync("supabase/migrations").filter((name) =>
    name.endsWith("_batch30e3_moderation.sql"),
  );
  assert.equal(matches.length, 1);
  const sql = readFileSync(`supabase/migrations/${matches[0]}`, "utf8");
  assert.match(sql, /where id = p_id and event_id = 'emergex-2026'/);
  assert.match(sql, /v_open is distinct from false/);
  assert.match(sql, /competition_local_attempts/);
  assert.match(sql, /competition_attempts/);
  assert.match(sql, /security invoker set search_path = ''/);
  assert.match(sql, /from public, anon, authenticated, service_role/);
  assert.match(sql, /p.event_id = 'emergex-2026'/);
});

test("sexual violence and abuse names are rejected without banning innocent substrings", () => {
  for (const [name, initial] of [
    ["rape", "R"],
    ["RAPE", "R"],
    ["r-a-p-e", "A"],
    ["r á p e", "A"],
    ["ＲＡＰＥ", "A"],
    ["rap", "E"],
    ["rapist", "A"],
    ["raping", "A"],
    ["sexual assault", "A"],
    ["child molester", "A"],
    ["pedophile", "A"],
  ]) {
    assert.equal(isInappropriateName(name, initial), true, name);
    assert.equal(parseRegistration(form(name, initial)), null, name);
  }
  for (const name of ["Draper", "Raphaël", "Rafael", "Grace", "Ralph"]) {
    assert.equal(isInappropriateName(name, "R"), false, name);
    assert.ok(parseRegistration(form(name, "R")), name);
  }
});

test("explicit anatomy and sexual slang are rejected without substring bans", () => {
  for (const [name, initial] of [
    ["penis", "A"],
    ["vagina", "A"],
    ["PENIS", "A"],
    ["V-a-g-i-n-a", "A"],
    ["p é n i s", "A"],
    ["peni", "S"],
    ["vagin", "A"],
    ["testicles", "A"],
    ["vulva", "A"],
    ["blow job", "A"],
    ["dildo", "A"],
    ["pussy", "A"],
  ]) {
    assert.equal(isInappropriateName(name, initial), true, name);
    assert.equal(parseRegistration(form(name, initial)), null, name);
  }
  for (const name of ["Penelope", "Virginia", "Regina", "Dick", "Draper", "Raphaël"]) {
    assert.equal(isInappropriateName(name, "R"), false, name);
    assert.ok(parseRegistration(form(name, "R")), name);
  }
});
