import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
const read = (path) => readFileSync(path, "utf8");

test("event shortcuts remain separate from Ranked and use the administrator guard", () => {
  const nav = read("components/play/navbar.tsx");
  assert.match(nav, /\{administrator && \(\s*<Link\s+href="\/admin\/event\/leaderboard"/);
  assert.match(nav, /route: "\/leaderboard"/);
  for (const path of ["app/admin/page.tsx", "app/admin/event/page.tsx"]) {
    const page = read(path);
    assert.match(page, /getVerifiedAdministrator/);
    assert.match(page, /href="\/admin\/event\/leaderboard"/);
  }
});

test("station keeps gameplay in its original tab and uses exact saved time formatting", () => {
  const station = read("app/admin/event/play/[participantId]/station.tsx");
  assert.match(
    station,
    /href="\/admin\/event\/leaderboard"\s+prefetch=\{false\}\s+target="_blank"\s+rel="noopener noreferrer"/,
  );
  assert.match(station, /formatLeaderboardTime\(best\)/);
  assert.match(station, /attempts?"\} remaining/);
  assert.match(station, /await reserveLocalAttempt\(request\)/);
  assert.match(station, /await finishLocalAttempt\(result\)/);
  const css = read("app/admin/event/play/[participantId]/station.module.css");
  assert.match(
    css,
    /\.station \.board :global\(\.game-stats\.practice-metrics\) \{[\s\S]*?grid-template-columns: repeat\(3, minmax\(0, 1fr\)\)/,
  );
});

test("leaderboard retains authorization, poll behavior and explicit fullscreen state", () => {
  const display = read("app/admin/event/leaderboard/display.tsx");
  assert.match(display, /\$50 CAD first-place prize/);
  assert.match(display, /addEventListener\("fullscreenchange"/);
  assert.match(display, /removeEventListener\("fullscreenchange"/);
  assert.match(display, /setTimeout\(refresh, 5000\)/);
  assert.match(display, /setSnapshot\(null\)/);
  assert.match(display, /data-state=\{status\}/);
  assert.match(display, /Exact ties share/);
  assert.match(read("app/api/admin/event/leaderboard/route.ts"), /private, no-store/);
  assert.doesNotMatch(display, /competition_participant_contacts|\.email\b/);
});

test("standalone registration retains authorization, consent and the existing registration action", () => {
  const page = read("app/admin/event/register/page.tsx");
  const admin = read("app/admin/event/page.tsx");
  const action = read("app/admin/event/actions.ts");
  assert.ok(
    page.indexOf("await getVerifiedAdministrator()") <
      page.indexOf("const isOpen = await loadRegistrationStatus()"),
  );
  assert.match(page, /\.eq\("id", EVENT_ID\)/);
  assert.match(page, /!isOpen/);
  assert.match(page, /action=\{registerParticipant\}/);
  for (const field of ["registrationId", "firstName", "lastInitial", "email", "consent"])
    assert.ok(page.includes(`name="${field}"`));
  assert.doesNotMatch(
    page,
    /Navbar|changeEventStatus|competition_participants|competition_participant_contacts|href="\/admin\/event\/participants"/,
  );
  assert.doesNotMatch(admin, /action=\{registerParticipant\}/);
  assert.match(admin, /href="\/admin\/event\/register"/);
  assert.match(
    action,
    /export async function registerParticipant\(form: FormData\) \{\s+await requireAdministrator\(\);/,
  );
  assert.match(action, /parseRegistration\(form\)/);
  assert.match(action, /"register_competition_participant"/);
  assert.match(
    action,
    /if \(status === "registered"\) redirect\(`\/admin\/event\/play\/\$\{registration.id\}`\)/,
  );
  assert.match(action, /redirect\(`\/admin\/event\/register\?status=\$\{status\}`\)/);
});

test("leaderboard links to registration only when live and open; station returns without management navigation", () => {
  const display = read("app/admin/event/leaderboard/display.tsx");
  const station = read("app/admin/event/play/[participantId]/station.tsx");
  assert.match(
    display,
    /status === "live" && snapshot\?\.isOpen \? \(\s*<Link[\s\S]*?href="\/admin\/event\/register"/,
  );
  assert.match(display, /Play the Challenge/);
  assert.doesNotMatch(display, /href="\/admin\/event"/);
  assert.match(
    station,
    /!locked && ready && \(\s*<Link[\s\S]*?href="\/admin\/event\/leaderboard"/,
  );
  assert.doesNotMatch(station, /href="\/admin\/event"/);
});
