import { createHmac } from "node:crypto";
import { isIP } from "node:net";
import { createClient } from "@/lib/supabase/sever";
import { createAdminClient } from "@/lib/supabase/admin";
import { parseFeedback } from "@/lib/feedback/validation";
import { readFeedbackJson } from "@/lib/feedback/request";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const reply = (body: object, status: number) => Response.json(body, { status, headers });

export async function POST(request: Request) {
  let input;
  try {
    input = parseFeedback(await readFeedbackJson(request));
  } catch {
    return reply({ error: "Invalid feedback request." }, 400);
  }
  if (!input)
    return reply(
      {
        error:
          "Choose a category, enter a title (3–100 characters) and feedback (10–2,000 characters).",
      },
      400,
    );
  try {
    const client = await createClient();
    const {
      data: { user },
      error,
    } = await client.auth.getUser();
    if (error && error.name !== "AuthSessionMissingError")
      return reply(
        { error: "Unable to verify your session. Please refresh and try again." },
        503,
      );
    const owner = user?.id ?? null;
    const secret = process.env.SUPABASE_SECRET_KEY;
    if (!secret) throw new Error("Missing server configuration");
    // Trust the platform-controlled header only on Vercel. Local or missing IPs share a conservative bucket.
    const forwarded =
      process.env.VERCEL === "1"
        ? request.headers.get("x-vercel-forwarded-for")?.trim()
        : null;
    const address = forwarded && isIP(forwarded) ? forwarded : "shared-fallback";
    const key = (scope: string, value: string) =>
      createHmac("sha256", secret)
        .update(`feedback-rate-v1:${scope}:${value}`)
        .digest("hex");
    const admin = createAdminClient();
    const { data, error: writeError } = await admin.rpc("submit_player_feedback", {
      p_category: input.category,
      p_title: input.title,
      p_message: input.message,
      p_user_id: owner,
      p_network_key: key("network", address),
      p_account_key: owner ? key("account", owner) : null,
    });
    if (writeError) throw new Error("Feedback write failed");
    if (data === null)
      return Response.json(
        { error: "Feedback limit reached. Please try again later." },
        { status: 429, headers: { ...headers, "Retry-After": "3600" } },
      );
    if (typeof data !== "string") throw new Error("Invalid feedback receipt");
    return reply({ ok: true }, 201);
  } catch {
    return reply(
      { error: "Feedback is temporarily unavailable. Please try again later." },
      503,
    );
  }
}
