import { createClient } from "@/lib/supabase/sever";
import { calculateLevelProgress, parseAccountTotalXp } from "@/lib/levels/progression";
import {
  APPEARANCE_FIELD,
  normalizeAppearance,
  parseAppearance,
} from "@/lib/profile/appearance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const reply = (body: object, status = 200) => Response.json(body, { status, headers });

async function ownedAppearance() {
  const client = await createClient();
  const {
    data: { user },
    error,
  } = await client.auth.getUser();
  if (error || !user) return null;
  const xp = await client
    .from("player_xp_profiles")
    .select("total_xp")
    .eq("user_id", user.id)
    .maybeSingle();
  if (xp.error) throw new Error("Account progression unavailable");
  const progress = calculateLevelProgress(parseAccountTotalXp(xp.data?.total_xp ?? 0));
  return { client, user, progress };
}

export async function GET() {
  try {
    const owned = await ownedAppearance();
    if (!owned) return reply({ error: "Sign in to personalize your profile." }, 401);
    return reply({
      userId: owned.user.id,
      totalXp: owned.progress.totalXp,
      appearance: normalizeAppearance(
        owned.user.user_metadata[APPEARANCE_FIELD],
        owned.progress.level,
      ),
    });
  } catch {
    return reply({ error: "Profile appearance is temporarily unavailable." }, 503);
  }
}

export async function PUT(request: Request) {
  try {
    // A JSON PUT from the same origin; no cross-origin or anonymous write surface.
    if (
      request.headers.get("sec-fetch-site") === "cross-site" ||
      !request.headers.get("content-type")?.startsWith("application/json")
    )
      return reply({ error: "Invalid appearance request." }, 400);
    const raw = await request.text();
    if (raw.length > 2048) return reply({ error: "Invalid appearance request." }, 400);
    let body: unknown;
    try {
      body = JSON.parse(raw);
    } catch {
      return reply({ error: "Invalid appearance request." }, 400);
    }
    if (!body || typeof body !== "object" || Array.isArray(body))
      return reply({ error: "Invalid appearance request." }, 400);
    const input = body as Record<string, unknown>;
    if (
      Object.keys(input).length !== 2 ||
      !Object.hasOwn(input, "userId") ||
      !Object.hasOwn(input, "appearance")
    )
      return reply({ error: "Invalid appearance request." }, 400);
    const owned = await ownedAppearance();
    if (!owned) return reply({ error: "Sign in to personalize your profile." }, 401);
    // An outdated tab cannot save one account's draft into a different account.
    if (input.userId !== owned.user.id)
      return reply({ error: "Your account changed. Refresh before saving." }, 409);
    const appearance = parseAppearance(input.appearance, owned.progress.level);
    if (!appearance) return reply({ error: "Choose available profile cosmetics." }, 400);
    // Only one namespaced, non-authoritative metadata field is updated. No service key or XP write.
    const result = await owned.client.auth.updateUser({
      data: { [APPEARANCE_FIELD]: appearance },
    });
    if (result.error || result.data.user?.id !== owned.user.id)
      throw new Error("Appearance save failed");
    return reply({ userId: owned.user.id, totalXp: owned.progress.totalXp, appearance });
  } catch {
    return reply({ error: "Could not save your profile appearance. Try again." }, 503);
  }
}
