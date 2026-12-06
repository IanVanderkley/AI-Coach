import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { hasAdministratorRole, isAdministrator } from "../lib/account/roles.ts";

test("only exact protected application role grants administration", () => {
  assert.equal(hasAdministratorRole({ mindsweeper_role: "administrator" }), true);
  for (const value of [
    null,
    undefined,
    "administrator",
    {},
    [],
    { mindsweeper_role: "admin" },
    { mindsweeper_role: "Administrator" },
    Object.create({ mindsweeper_role: "administrator" }),
  ]) {
    assert.equal(hasAdministratorRole(value), false);
  }
});

test("profile metadata and usernames never grant administration", () => {
  assert.equal(isAdministrator(null), false);
  assert.equal(
    isAdministrator({
      user_metadata: { mindsweeper_role: "administrator", username: "administrator" },
    }),
    false,
  );
  assert.equal(
    isAdministrator({ app_metadata: {}, email: "mindsweepercoach@gmail.com" }),
    false,
  );
  assert.equal(
    isAdministrator({ app_metadata: { mindsweeper_role: "administrator" } }),
    true,
  );
});

test("admin page uses verified server authorization before rendering", () => {
  const page = readFileSync(new URL("../app/admin/page.tsx", import.meta.url), "utf8");
  const guard = readFileSync(
    new URL("../lib/account/server-authorization.ts", import.meta.url),
    "utf8",
  );
  assert.match(guard, /auth\.getUser\(\)/);
  assert.match(guard, /isAdministrator\(user\)/);
  assert.match(page, /if \(!administrator\) notFound\(\)/);
});

test("all Ranked gameplay endpoints deny administrators before privileged database work", () => {
  for (const route of ["", "current/", "reveal/", "flag/", "chord/"]) {
    const source = readFileSync(
      new URL("../app/api/ranked/matches/" + route + "route.ts", import.meta.url),
      "utf8",
    );
    const denial = source.indexOf("if (administrator)");
    assert.ok(denial >= 0, route);
    assert.ok(denial < source.indexOf("const admin = createAdminClient()"), route);
    assert.match(source.slice(denial, denial + 250), /status: 403/);
  }
});
