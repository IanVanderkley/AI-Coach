import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";
import {
  COSMETICS,
  COSMETIC_KEYS,
  DEFAULT_APPEARANCE,
  normalizeAppearance,
  parseAppearance,
  isUnlocked,
  levelMilestone,
} from "../lib/profile/appearance.ts";
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
test("defaults are selectable at level one and every catalog has unique IDs", () => {
  assert.deepEqual(parseAppearance(DEFAULT_APPEARANCE, 1), DEFAULT_APPEARANCE);
  for (const key of COSMETIC_KEYS) {
    assert.equal(
      new Set(COSMETICS[key].map((choice) => choice.id)).size,
      COSMETICS[key].length,
    );
    assert.ok(isUnlocked(key, DEFAULT_APPEARANCE[key], 1));
  }
});
test("malformed metadata and locked cosmetics fall back without accepting arbitrary styles", () => {
  for (const value of [
    null,
    [],
    "bad",
    { avatar: "<script>", accent: "url(evil)", title: "veteran" },
  ])
    assert.deepEqual(normalizeAppearance(value, 1), DEFAULT_APPEARANCE);
  assert.deepEqual(normalizeAppearance({ avatar: "shield", banner: "aurora" }, 1), {
    ...DEFAULT_APPEARANCE,
    avatar: "shield",
  });
});
test("strict writes reject unknown extra partial and locked fields", () => {
  assert.equal(parseAppearance({ avatar: "mine" }, 1), null);
  assert.equal(parseAppearance({ ...DEFAULT_APPEARANCE, role: "admin" }, 10), null);
  assert.equal(parseAppearance({ ...DEFAULT_APPEARANCE, accent: "#fff" }, 10), null);
  assert.equal(parseAppearance({ ...DEFAULT_APPEARANCE, avatar: "gem" }, 4), null);
  assert.deepEqual(parseAppearance({ ...DEFAULT_APPEARANCE, avatar: "gem" }, 5), {
    ...DEFAULT_APPEARANCE,
    avatar: "gem",
  });
});
test("level boundaries and milestones do not use cosmetic metadata", () => {
  assert.equal(isUnlocked("title", "tactician", 2), false);
  assert.equal(isUnlocked("title", "tactician", 3), true);
  assert.equal(isUnlocked("title", "veteran", NaN), false);
  assert.deepEqual(
    [1, 2, 3, 4, 5, 9, 10, 100].map(levelMilestone),
    [1, 1, 3, 3, 5, 5, 10, 10],
  );
});
test("appearance route uses authenticated owner and server-read XP for every write", () => {
  const route = read("app/api/profile/appearance/route.ts");
  assert.match(route, /client\.auth\.getUser\(\)/);
  assert.match(route, /\.eq\("user_id", user\.id\)/);
  assert.match(route, /input\.userId !== owned\.user\.id/);
  assert.match(route, /parseAppearance\(input\.appearance, owned\.progress\.level\)/);
  assert.match(route, /private, no-store/);
  assert.doesNotMatch(route, /createAdminClient|app_metadata|\.rpc\(|\.upsert\(/);
});
test("private profile preview saves explicitly and resets without modifying other account fields", () => {
  const ui = read("components/profile/profile-appearance.tsx");
  assert.match(ui, /key=\{view\.account\.userId\}/);
  assert.match(ui, /account\.userId/);
  assert.match(ui, /onClick=\{save\}/);
  assert.match(ui, /setDraft\(\{\s*\.\.\.DEFAULT_APPEARANCE\s*\}\)/);
  assert.match(ui, /setDraft\(saved\)/);
  assert.doesNotMatch(ui, /localStorage|dangerouslySetInnerHTML|\.auth\.updateUser/);
  assert.match(
    read("components/profile/practice-profile.tsx"),
    /<ProfileAppearance\s*\/>/,
  );
});
