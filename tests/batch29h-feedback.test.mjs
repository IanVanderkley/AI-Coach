import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, readdirSync } from "node:fs";
import {
  parseFeedback,
  parseTriage,
  parseInboxQuery,
  feedbackSearchPattern,
} from "../lib/feedback/validation.ts";
import { readFeedbackJson } from "../lib/feedback/request.ts";
const valid = {
  category: "bug",
  title: "Test issue",
  message: "Test message for feedback.",
};
const read = (p) => readFileSync(new URL(`../${p}`, import.meta.url), "utf8");
const id = "00000000-0000-4000-8000-000000000001";
test("feedback accepts each category and trims text", () => {
  for (const category of ["bug", "feature", "coaching", "general"])
    assert.deepEqual(
      parseFeedback({
        ...valid,
        category,
        title: " Test issue ",
        message: " Test message for feedback. ",
      }),
      { ...valid, category },
    );
});
test("feedback rejects spoofed identity, invalid categories, control characters and limits", () => {
  for (const input of [
    null,
    [],
    { ...valid, userId: id },
    { ...valid, status: "resolved" },
    { ...valid, category: "invalid" },
    { ...valid, title: "ab" },
    { ...valid, title: "x".repeat(101) },
    { ...valid, message: "x".repeat(2001) },
    { ...valid, message: "short" },
    { ...valid, title: "ab\u0000cd" },
  ])
    assert.equal(parseFeedback(input), null);
});
test("triage validates only UUID and catalog fields", () => {
  assert.deepEqual(parseTriage(id, "planned", "high"), {
    id,
    status: "planned",
    priority: "high",
  });
  assert.equal(parseTriage("bad", "new", "low"), null);
  assert.equal(parseTriage(id, "admin", "low"), null);
  assert.equal(parseTriage(id, "new", "urgent"), null);
});
test("inbox filters are allowlisted, bounded and escape literal wildcard search", () => {
  assert.deepEqual(
    parseInboxQuery({
      page: "-1",
      category: "bad",
      status: "resolved",
      priority: "low",
      q: "  test  ",
    }),
    { search: "test", page: 1, category: "", status: "resolved", priority: "low" },
  );
  assert.equal(parseInboxQuery({ page: "9999" }).page, 1000);
  assert.equal(parseInboxQuery({ q: "x".repeat(90) }).search.length, 80);
  assert.equal(feedbackSearchPattern("a%b_c\\d"), "%a\\%b\\_c\\\\d%");
});
test("bounded request reader rejects cross-site, malformed, oversized and non-JSON requests", async () => {
  const make = (body, headers = {}) =>
    new Request("http://localhost/api/feedback", {
      method: "POST",
      headers: { "content-type": "application/json", ...headers },
      body,
    });
  assert.deepEqual(await readFeedbackJson(make(JSON.stringify(valid))), valid);
  for (const request of [
    make("{}", { "sec-fetch-site": "cross-site" }),
    make("{}", { origin: "https://example.invalid" }),
    make("{}", { "content-type": "text/plain" }),
    make("not json"),
    make(JSON.stringify("x".repeat(17000))),
  ])
    await assert.rejects(readFeedbackJson(request));
});
test("submission route derives identity and hashed rate keys server-side", () => {
  const s = read("app/api/feedback/route.ts");
  assert.match(s, /client\.auth\.getUser\(\)/);
  assert.match(s, /p_user_id:\s*owner/);
  assert.match(s, /createHmac\("sha256",\s*secret\)/);
  assert.match(s, /process\.env\.VERCEL === "1"/);
  assert.match(s, /rpc\("submit_player_feedback"/);
  assert.doesNotMatch(s, /export async function GET/);
});
test("admin page and both actions verify administrator before data access", () => {
  const page = read("app/admin/feedback/page.tsx"),
    actions = read("app/admin/feedback/actions.ts");
  assert.ok(
    page.indexOf("await getVerifiedAdministrator()") <
      page.indexOf("const admin = createAdminClient()"),
  );
  assert.equal((actions.match(/await getVerifiedAdministrator\(\)/g) ?? []).length, 2);
  assert.match(actions, /form\.get\("confirm"\) !== "DELETE"/);
  assert.doesNotMatch(page, /dangerouslySetInnerHTML/);
  assert.match(page, /\.ilike\("search_text",\s*feedbackSearchPattern/);
});
test("migration enables RLS and serializes rate checks with service-only access", () => {
  const dir = new URL("../supabase/migrations/", import.meta.url);
  const file = readdirSync(dir).find((n) => n.endsWith("_batch29h_feedback.sql"));
  assert.ok(file);
  const s = readFileSync(new URL(file, dir), "utf8");
  assert.equal((s.match(/enable row level security/g) ?? []).length, 2);
  assert.match(s, /security invoker set search_path = ''/);
  assert.match(s, /pg_advisory_xact_lock/);
  assert.match(s, /on delete set null/);
  assert.match(
    s,
    /revoke all on function[\s\S]*?from public, anon, authenticated, service_role/,
  );
  assert.match(s, /grant execute on function[\s\S]*?to service_role/);
});
