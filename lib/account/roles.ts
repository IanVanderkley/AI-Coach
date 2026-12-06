// Only protected Supabase app_metadata can grant this application role.
// Client-side use is for presentation only; server-side callers must verify auth.
export function hasAdministratorRole(metadata: unknown): boolean {
  return (
    typeof metadata === "object" &&
    metadata !== null &&
    !Array.isArray(metadata) &&
    Object.hasOwn(metadata, "mindsweeper_role") &&
    (metadata as Record<string, unknown>).mindsweeper_role === "administrator"
  );
}

export function isAdministrator(
  user: { app_metadata?: unknown } | null | undefined,
): boolean {
  return hasAdministratorRole(user?.app_metadata);
}
