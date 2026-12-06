"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { isAdministrator } from "@/lib/account/roles";
import { Gamepad2, ShieldCheck, Trophy } from "lucide-react";

export function ModeSelector() {
  const [administrator, setAdministrator] = useState(false);
  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) return;
    let active = true;
    let revision = 0;
    const initial = revision;
    void client.auth
      .getUser()
      .then(({ data, error }) => {
        if (active && revision === initial)
          setAdministrator(!error && isAdministrator(data.user));
      })
      .catch(() => {
        if (active && revision === initial) setAdministrator(false);
      });
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) => {
      revision++;
      if (active) setAdministrator(isAdministrator(session?.user));
    });
    return () => {
      active = false;
      subscription.unsubscribe();
    };
  }, []);
  return (
    <div className="mode-selector" role="group" aria-label="Game mode">
      {/* Practice Mode remains selected on the homepage. */}
      <button type="button" className="mode-button selected" aria-pressed="true">
        <Gamepad2 size={18} aria-hidden="true" />
        Practice Mode
      </button>

      {/* Open the separate Ranked page. */}
      {administrator ? (
        <Link href="/admin" className="mode-button ranked">
          <ShieldCheck size={17} aria-hidden="true" />
          Event Administration
        </Link>
      ) : (
        <Link
          href="/ranked"
          className="mode-button ranked"
          title="View your Ranked match"
        >
          <Trophy size={17} aria-hidden="true" />
          Play Ranked
        </Link>
      )}
    </div>
  );
}
