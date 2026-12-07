import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");
test("risk presentation lists alternatives once and avoids repeating zero-risk suggestions", () => {
  const ui = read("components/coach/move-risk-panel.tsx");
  assert.doesNotMatch(ui, /Safe squares:/);
  assert.match(ui, /locations\(result\.alternatives\)/);
  assert.match(ui, /result\.bestCount !== null && result\.bestCount !== "0"/);
  assert.match(ui, /riskPercent\(BigInt\(target\.mineLayouts!/);
  assert.match(ui, /not the combined probability/);
});
test("new coaching disclosures share native open and closed indicators", () => {
  const css = read("styles/coaching-replay-polish.css");
  for (const selector of [
    /details:is\([\s\S]*?\.coach-local-questions,[\s\S]*?\.coach-move-risk[\s\S]*?> summary::after/,
    /details\[open\]:is\([\s\S]*?\.coach-local-questions,[\s\S]*?\.coach-move-risk[\s\S]*?> summary::after/,
  ])
    assert.match(css, selector);
});
test("graphical cosmetic controls retain explicit selection and level gates", () => {
  const ui = read("components/profile/profile-appearance.tsx");
  assert.match(ui, /aria-pressed=\{selected\}/);
  assert.match(ui, /disabled=\{saving \|\| locked\}/);
  assert.match(ui, /choice.level > progress.level/);
  assert.match(ui, /normalizeAppearance\(/);
  assert.match(ui, /Level \$\{choice.level\} required/);
  assert.match(ui, /current.featured !== "level" &&/);
});
test("feedback labels are presentation-only and triage keeps exact values", () => {
  const ui = read("app/admin/feedback/page.tsx");
  assert.match(ui, /value=\{s\}>\s*\{displayLabel\(s\)\}/);
  assert.match(ui, /value=\{p\}>\s*\{displayLabel\(p\)\}/);
  assert.match(ui, /aria-label="Permanently remove feedback"/);
  assert.match(ui, /await getVerifiedAdministrator\(\)/);
});
