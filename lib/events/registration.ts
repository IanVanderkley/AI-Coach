import { isInappropriateName } from "./name-moderation.ts";

export const EVENT_ID = "emergex-2026";

export type Registration = {
  id: string;
  firstName: string;
  lastInitial: string;
  email: string | null;
};

// Normalize names without forcing participants to use ASCII-only spellings.
const namePattern = /^[\p{L}\p{M}]+(?:[ '\u2019-][\p{L}\p{M}]+)*$/u;
const initialPattern = /^\p{L}\.?$/u;
const idPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

export function parseRegistration(form: FormData): Registration | null {
  const id = form.get("registrationId");
  const rawName = form.get("firstName");
  const rawInitial = form.get("lastInitial");
  const rawEmail = form.get("email");
  if (
    typeof id !== "string" ||
    !idPattern.test(id) ||
    typeof rawName !== "string" ||
    typeof rawInitial !== "string" ||
    typeof rawEmail !== "string" ||
    form.get("consent") !== "on"
  )
    return null;

  const firstName = rawName.trim().normalize("NFC");
  const initial = rawInitial.trim().normalize("NFC");
  const email = rawEmail.trim();
  if (!firstName || [...firstName].length > 40 || !namePattern.test(firstName))
    return null;
  if (!initialPattern.test(initial)) return null;
  const lastInitial = initial.replace(/\.$/, "");
  if (isInappropriateName(firstName, lastInitial)) return null;
  // Uppercase where this produces a single Unicode letter (e.g. avoid expanding ß).
  const upper = lastInitial.toUpperCase();
  if (
    email &&
    (email.length > 254 ||
      !/^[^\s@\u0000-\u001f\u007f]+@[^\s@\u0000-\u001f\u007f]+\.[^\s@\u0000-\u001f\u007f]+$/u.test(
        email,
      ))
  )
    return null;
  return {
    id,
    firstName,
    lastInitial: [...upper].length === 1 ? upper : lastInitial,
    email: email || null,
  };
}
