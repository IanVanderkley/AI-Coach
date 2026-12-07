import Link from "next/link";
import { randomUUID } from "node:crypto";
import { notFound } from "next/navigation";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import { createAdminClient } from "@/lib/supabase/admin";
import { EVENT_ID } from "@/lib/events/registration";
import { registerParticipant } from "../actions";
import formStyles from "../event.module.css";
import styles from "./register.module.css";

export const dynamic = "force-dynamic";

const notices: Record<string, string> = {
  invalid:
    "Enter an appropriate name and check the registration fields and leaderboard consent.",
  closed: "Registration is closed.",
  error:
    "Registration could not be confirmed. Ask a staff member to check before trying again.",
};

async function loadRegistrationStatus(): Promise<boolean | null> {
  try {
    const { data, error } = await createAdminClient()
      .from("competition_events")
      .select("is_open")
      .eq("id", EVENT_ID)
      .single();
    return !error && typeof data?.is_open === "boolean" ? data.is_open : null;
  } catch {
    return null;
  }
}

export default async function RegisterPage({
  searchParams,
}: {
  searchParams: Promise<{ status?: string | string[] }>;
}) {
  if (!(await getVerifiedAdministrator().catch(() => null))) notFound();
  const { status } = await searchParams;
  const isOpen = await loadRegistrationStatus();
  const notice =
    typeof status === "string" && Object.hasOwn(notices, status) ? notices[status] : null;

  return (
    <main className={`page-shell ${styles.registration}`} id="main-content">
      <header className={styles.heading}>
        <p className="eyebrow">EMERGEX 2026 · FASTEST CLEAR CHALLENGE</p>
        <h1>
          Register for the Challenge<span className="title-period">.</span>
        </h1>
        <p>Beginner · 9 × 9 · 10 mines · Three attempts</p>
        <strong className={styles.prize}>$50 CAD first-place prize</strong>
      </header>
      <section className={formStyles.panel} aria-label="Participant registration">
        {notice && (
          <p className={formStyles.notice} role="alert">
            {notice}
          </p>
        )}
        {isOpen === null ? (
          <p role="alert">
            Registration is unavailable. Please ask a staff member for help.
          </p>
        ) : !isOpen ? (
          <p>Registration is closed. Please return to the leaderboard.</p>
        ) : (
          <>
            <p className={formStyles.hint}>
              Use an appropriate first name and last initial for the public display.
            </p>
            <form className={formStyles.form} action={registerParticipant}>
              <input type="hidden" name="registrationId" value={randomUUID()} />
              <div className={formStyles.names}>
                <label>
                  First name
                  <input name="firstName" required maxLength={80} autoComplete="off" />
                </label>
                <label>
                  Last initial
                  <input name="lastInitial" required maxLength={4} autoComplete="off" />
                </label>
              </div>
              <label>
                Email (optional)
                <input name="email" type="email" maxLength={254} autoComplete="off" />
              </label>
              <p className={formStyles.hint}>
                Providing an email allows us to contact you if you win the $50 CAD
                first-place prize. Never shown on the leaderboard. Contact records will be
                removed after the prize is distributed.
              </p>
              <label className={formStyles.consent}>
                <input type="checkbox" name="consent" required />I agree to have my first
                name, last initial and score displayed on the event leaderboard.
              </label>
              <button className={formStyles.button} type="submit">
                Register & Play
              </button>
            </form>
          </>
        )}
      </section>
      <Link className={styles.back} href="/admin/event/leaderboard" prefetch={false}>
        Return to leaderboard
      </Link>
    </main>
  );
}
