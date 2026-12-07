import Link from "next/link";
import { notFound } from "next/navigation";
import { ShieldCheck } from "lucide-react";
import { Navbar } from "@/components/play/navbar";
import { getVerifiedAdministrator } from "@/lib/account/server-authorization";
import styles from "./admin.module.css";

export const dynamic = "force-dynamic";

export default async function AdminPage() {
  const administrator = await getVerifiedAdministrator().catch(() => null);
  if (!administrator) notFound();

  return (
    <>
      <Navbar />
      <main className="page-shell" id="main-content">
        <div className="page-heading">
          <div>
            <p className="eyebrow">MINDSWEEPER ADMINISTRATION</p>
            <h1>
              Administration<span className="title-period">.</span>
            </h1>
          </div>
        </div>
        <section className={styles.panel} aria-labelledby="admin-access-heading">
          <ShieldCheck size={28} aria-hidden="true" />
          <h2 id="admin-access-heading">Administrator access</h2>
          <p>Signed in with a verified administrator account.</p>
          <p>
            Ranked gameplay is disabled for this account. Use your personal account to
            compete.
          </p>
        </section>
        <section className={styles.panel} aria-labelledby="feedback-heading">
          <h2 id="feedback-heading">Player feedback</h2>
          <p>Review private suggestions, bug reports and coaching feedback.</p>
          <Link href="/admin/feedback">Manage player feedback</Link>
        </section>
        <section className={styles.panel} aria-labelledby="event-heading">
          <h2 id="event-heading">EmergEx 2026</h2>
          <p>Manage participant registration and open or close the competition.</p>
          <Link href="/admin/event">Manage EmergEx event</Link>
          <Link
            className={styles.eventButton}
            href="/admin/event/leaderboard"
            prefetch={false}
          >
            EmergEx 2026 event leaderboard
          </Link>
          <Link href="/">Return to Practice</Link>
        </section>
      </main>
    </>
  );
}
