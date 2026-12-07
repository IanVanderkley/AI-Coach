"use client";

import Link from "next/link";
import { Bomb, Shield, Target, Zap, Gem, Trophy } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { getSupabaseBrowserClient } from "@/lib/supabase/client";
import { calculateLevelProgress } from "@/lib/levels/progression";
import {
  COSMETICS,
  COSMETIC_KEYS,
  DEFAULT_APPEARANCE,
  normalizeAppearance,
  levelMilestone,
  type Appearance,
  type CosmeticKey,
} from "@/lib/profile/appearance";

const icons = {
  mine: Bomb,
  shield: Shield,
  target: Target,
  bolt: Zap,
  gem: Gem,
  trophy: Trophy,
};
const labels: Record<CosmeticKey, string> = {
  avatar: "Avatar",
  banner: "Banner",
  accent: "Accent colour",
  title: "Player title",
  featured: "Featured progression",
};
type Account = { userId: string; totalXp: number; appearance: Appearance };
type View = { kind: "loading" | "guest" | "error" } | { kind: "ready"; account: Account };
const endpoint = "/api/profile/appearance";
function readAccount(value: unknown): Account {
  if (!value || typeof value !== "object") throw new Error("Invalid appearance response");
  const body = value as Record<string, unknown>;
  if (typeof body.userId !== "string" || !body.userId || typeof body.totalXp !== "number")
    throw new Error("Invalid account");
  const progress = calculateLevelProgress(body.totalXp);
  return {
    userId: body.userId,
    totalXp: progress.totalXp,
    appearance: normalizeAppearance(body.appearance, progress.level),
  };
}

export function ProfileAppearance() {
  const [view, setView] = useState<View>({ kind: "loading" });
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const client = getSupabaseBrowserClient();
    if (!client) {
      setView({ kind: "guest" });
      return;
    }
    let active = true;
    let revision = 0;
    let identity: string | null | undefined;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let controller: AbortController | undefined;
    function load(userId: string | null) {
      if (!active || identity === userId) return;
      identity = userId;
      const current = ++revision;
      clearTimeout(timer);
      controller?.abort();
      if (!userId) {
        setView({ kind: "guest" });
        return;
      }
      setView({ kind: "loading" });
      timer = setTimeout(async () => {
        controller = new AbortController();
        try {
          const response = await fetch(endpoint, {
            cache: "no-store",
            signal: controller.signal,
          });
          if (!response.ok) throw new Error("Unable to load appearance");
          const account = readAccount(await response.json());
          if (account.userId !== userId) throw new Error("Account changed");
          if (active && revision === current) setView({ kind: "ready", account });
        } catch {
          if (active && revision === current) setView({ kind: "error" });
        }
      }, 0);
    }
    setView({ kind: "loading" });
    const {
      data: { subscription },
    } = client.auth.onAuthStateChange((_event, session) =>
      load(session?.user.id ?? null),
    );
    return () => {
      active = false;
      revision++;
      clearTimeout(timer);
      controller?.abort();
      subscription.unsubscribe();
    };
  }, [retry]);
  if (view.kind === "ready")
    return <AppearanceEditor key={view.account.userId} account={view.account} />;
  return (
    <section className="profile-appearance" aria-label="Profile personalization">
      <h2>Make it yours</h2>
      {view.kind === "loading" ? (
        <p role="status">Loading your player card…</p>
      ) : view.kind === "guest" ? (
        <p>
          <Link href="/sign-in">Sign in</Link> to customize your player card and unlock
          cosmetics as you level up.
        </p>
      ) : (
        <>
          <p role="alert">Profile appearance could not be loaded.</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)}>
            Retry
          </button>
        </>
      )}
    </section>
  );
}

function AppearanceEditor({ account }: { account: Account }) {
  const [saved, setSaved] = useState(account.appearance);
  const [draft, setDraft] = useState(account.appearance);
  const [totalXp, setTotalXp] = useState(account.totalXp);
  const [editing, setEditing] = useState(false);
  const [saving, setSaving] = useState(false);
  const [notice, setNotice] = useState("");
  const [failed, setFailed] = useState(false);
  const inFlight = useRef(false);
  const live = useRef(true);
  useEffect(() => {
    live.current = true;
    return () => {
      live.current = false;
    };
  }, []);
  const progress = calculateLevelProgress(totalXp);
  const current = editing ? draft : saved;
  const Avatar = icons[current.avatar];
  const title = COSMETICS.title.find((choice) => choice.id === current.title)?.label;
  const featured = {
    level: `Level ${progress.level.toLocaleString()}`,
    xp: `${progress.totalXp.toLocaleString()} XP`,
    next: `${progress.xpToNextLevel.toLocaleString()} XP remaining`,
    milestone: `Reached Level ${levelMilestone(progress.level)}`,
  }[current.featured];
  const changed = COSMETIC_KEYS.some((key) => draft[key] !== saved[key]);
  async function save() {
    if (inFlight.current || !changed) return;
    inFlight.current = true;
    setSaving(true);
    setNotice("");
    setFailed(false);
    try {
      const response = await fetch(endpoint, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ userId: account.userId, appearance: draft }),
      });
      if (!response.ok) throw new Error("Save failed");
      const result = readAccount(await response.json());
      if (result.userId !== account.userId) throw new Error("Account changed");
      if (live.current) {
        setSaved(result.appearance);
        setDraft(result.appearance);
        setTotalXp(result.totalXp);
        setEditing(false);
        setNotice("Appearance saved to your account.");
      }
    } catch {
      if (live.current) {
        setNotice(
          "Could not confirm the save. Refresh to check your saved choices before trying again.",
        );
        setFailed(true);
      }
    } finally {
      inFlight.current = false;
      if (live.current) setSaving(false);
    }
  }
  return (
    <section className="profile-appearance" aria-label="Profile personalization">
      <div className="profile-appearance-heading">
        <h2>Your player card</h2>
        <span>Private dashboard · Cosmetic only</span>
      </div>
      <div
        className="profile-appearance-preview"
        data-banner={current.banner}
        data-accent={current.accent}
      >
        <div className="profile-appearance-avatar">
          <Avatar size={32} aria-hidden="true" />
        </div>
        <div>
          <p>{editing ? "Live preview" : "Player title"}</p>
          <h3>{title}</h3>
          <p>{featured}</p>
        </div>
        {current.featured !== "level" && (
          <div className="profile-appearance-level">
            LEVEL {progress.level.toLocaleString()}
          </div>
        )}
      </div>
      <p className="profile-appearance-milestones">
        Level milestones:{" "}
        {[1, 3, 5, 10].map((level) => (
          <span key={level} data-earned={progress.level >= level}>
            Level {level} · {progress.level >= level ? "Earned" : "Locked"}
          </span>
        ))}
      </p>
      {!editing ? (
        <button
          type="button"
          onClick={() => {
            setDraft(saved);
            setNotice("");
            setEditing(true);
          }}
        >
          Customize profile
        </button>
      ) : (
        <>
          <p>
            Unlock more preset cosmetics with account XP. Player titles are cosmetic, not
            competitive ranks.
          </p>
          <div className="profile-appearance-options">
            {COSMETIC_KEYS.map((key) => {
              if (key === "avatar" || key === "banner" || key === "accent") {
                return (
                  <fieldset
                    key={key}
                    className="profile-cosmetic-group"
                    disabled={saving}
                  >
                    <legend>{labels[key]}</legend>
                    <div className="profile-cosmetic-grid">
                      {COSMETICS[key].map((choice) => {
                        const ChoiceIcon =
                          key === "avatar"
                            ? icons[choice.id as Appearance["avatar"]]
                            : null;
                        const locked = choice.level > progress.level;
                        const selected = draft[key] === choice.id;
                        return (
                          <button
                            key={choice.id}
                            type="button"
                            className="profile-cosmetic-tile"
                            aria-pressed={selected}
                            disabled={saving || locked}
                            onClick={() =>
                              setDraft((previous) =>
                                normalizeAppearance(
                                  { ...previous, [key]: choice.id },
                                  progress.level,
                                ),
                              )
                            }
                          >
                            {ChoiceIcon ? (
                              <ChoiceIcon size={24} aria-hidden="true" />
                            ) : (
                              <span
                                className="profile-cosmetic-swatch"
                                data-banner={key === "banner" ? choice.id : undefined}
                                data-accent={key === "accent" ? choice.id : undefined}
                                aria-hidden="true"
                              />
                            )}
                            <span>{choice.label}</span>
                            <small>
                              {locked
                                ? `Level ${choice.level} required`
                                : selected
                                  ? "Selected"
                                  : "Available"}
                            </small>
                          </button>
                        );
                      })}
                    </div>
                  </fieldset>
                );
              }
              return (
                <label key={key}>
                  {labels[key]}
                  <select
                    value={draft[key]}
                    disabled={saving}
                    onChange={(event) =>
                      setDraft((previous) =>
                        normalizeAppearance(
                          { ...previous, [key]: event.target.value },
                          progress.level,
                        ),
                      )
                    }
                  >
                    {COSMETICS[key].map((choice) => (
                      <option
                        key={choice.id}
                        value={choice.id}
                        disabled={choice.level > progress.level}
                      >
                        {choice.label}
                        {choice.level > progress.level
                          ? ` — unlocks at Level ${choice.level}`
                          : ""}
                      </option>
                    ))}
                  </select>
                </label>
              );
            })}
          </div>
          <div className="profile-appearance-actions">
            <button type="button" disabled={saving || !changed} onClick={save}>
              {saving ? "Saving…" : "Save appearance"}
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => setDraft({ ...DEFAULT_APPEARANCE })}
            >
              Reset preview
            </button>
            <button
              type="button"
              disabled={saving}
              onClick={() => {
                setDraft(saved);
                setEditing(false);
                setNotice("");
              }}
            >
              Cancel
            </button>
          </div>
        </>
      )}
      {notice && <p role={failed ? "alert" : "status"}>{notice}</p>}
    </section>
  );
}
