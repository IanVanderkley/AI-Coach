import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import {
  callbackPath,
  confirmationMessage,
  registrationNextStep,
} from "../lib/account/validation.ts";

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), "utf8");

test("pending registration opens verification; an actual session continues to profile", () => {
  assert.equal(registrationNextStep(false, null), "check-email");
  assert.equal(registrationNextStep(true, null), "profile");
  assert.equal(callbackPath("signup"), "/profile");
});

test("existing-email responses use the same neutral verification presentation", () => {
  for (const code of ["user_already_exists", "email_exists"]) {
    assert.equal(registrationNextStep(false, { code }), "check-email");
  }
  assert.match(confirmationMessage("signup"), /If this address can be registered/);
});

test("real signup errors never advance to a confirmation or profile", () => {
  for (const error of [
    { code: "weak_password" },
    { code: "over_email_send_rate_limit" },
    {},
    { code: "unknown" },
  ]) {
    assert.equal(registrationNextStep(false, error), "error");
    assert.equal(registrationNextStep(true, error), "error");
  }
});

test("verification view has a focused heading and explicit recovery paths", () => {
  const form = read("components/account/sign-in-form.tsx");
  assert.match(form, /registrationNextStep\(Boolean\(data\.session\), error\)/);
  assert.match(form, /switchMode\("check-email"\)/);
  assert.match(form, /verificationHeading\.current\?\.focus\(\)/);
  const start = form.indexOf('if (mode === "check-email") {');
  const end = form.indexOf("const emailOnly", start);
  assert.ok(start >= 0 && end > start);
  const view = form.slice(start, end);
  assert.match(view, /Check your email\./);
  assert.match(view, /confirmationMessage\("signup"\)/);
  assert.match(view, /switchMode\("resend"\)/);
  assert.match(view, /switchMode\("sign-in"\)/);
  assert.match(view, /switchMode\("create"\)/);
  assert.doesNotMatch(view, /name="password"|localStorage|sessionStorage|router\.push/);
  assert.match(form, /auth\.resend\(/);
  assert.match(form, /router\.push\("\/profile"\)/);
});
