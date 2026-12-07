export type ContactResult =
  | { status: "found"; email: string }
  | { status: "missing" }
  | { status: "unavailable" };

export function parseContactParticipantId(value: unknown): string | null {
  return typeof value === "string" &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value)
    ? value.toLowerCase()
    : null;
}

// Distinguish an absent optional contact from a malformed stored record.
export function parseContactRow(value: unknown): ContactResult {
  if (value === null) return { status: "missing" };
  if (!value || typeof value !== "object" || Array.isArray(value))
    return { status: "unavailable" };
  const email = (value as Record<string, unknown>).email;
  if (
    typeof email !== "string" ||
    email.length > 254 ||
    !/^[^\s@\u0000-\u001f\u007f]+@[^\s@\u0000-\u001f\u007f]+\.[^\s@\u0000-\u001f\u007f]+$/u.test(
      email,
    )
  )
    return { status: "unavailable" };
  return { status: "found", email };
}
