/** Cosmetic choices only. No choice grants permissions, XP or competitive rewards. */
export const APPEARANCE_FIELD = "profile_appearance_v1";
export const COSMETICS = {
  avatar: [
    { id: "mine", label: "Classic mine", level: 1 },
    { id: "shield", label: "Shield", level: 1 },
    { id: "target", label: "Target", level: 1 },
    { id: "bolt", label: "Lightning", level: 3 },
    { id: "gem", label: "Crystal", level: 5 },
    { id: "trophy", label: "Trophy", level: 10 },
  ],
  banner: [
    { id: "graphite", label: "Graphite", level: 1 },
    { id: "crimson", label: "Crimson", level: 1 },
    { id: "ocean", label: "Ocean", level: 1 },
    { id: "aurora", label: "Aurora", level: 3 },
    { id: "gold", label: "Gold", level: 5 },
  ],
  accent: [
    { id: "red", label: "Red", level: 1 },
    { id: "blue", label: "Blue", level: 1 },
    { id: "green", label: "Green", level: 1 },
    { id: "violet", label: "Violet", level: 3 },
    { id: "amber", label: "Amber", level: 5 },
  ],
  title: [
    { id: "player", label: "Minesweeper", level: 1 },
    { id: "explorer", label: "Puzzle Explorer", level: 1 },
    { id: "tactician", label: "Tactician", level: 3 },
    { id: "strategist", label: "Strategist", level: 5 },
    { id: "veteran", label: "Veteran", level: 10 },
  ],
  featured: [
    { id: "level", label: "Account level", level: 1 },
    { id: "xp", label: "Lifetime XP", level: 1 },
    { id: "next", label: "XP to next level", level: 1 },
    { id: "milestone", label: "Level milestone", level: 1 },
  ],
} as const;
export type CosmeticKey = keyof typeof COSMETICS;
export type Appearance = { [K in CosmeticKey]: (typeof COSMETICS)[K][number]["id"] };
export const DEFAULT_APPEARANCE: Appearance = {
  avatar: "mine",
  banner: "graphite",
  accent: "red",
  title: "player",
  featured: "level",
};
export const COSMETIC_KEYS = Object.keys(COSMETICS) as CosmeticKey[];
const record = (value: unknown): value is Record<string, unknown> =>
  typeof value === "object" && value !== null && !Array.isArray(value);
export function isUnlocked(key: CosmeticKey, id: unknown, level: number): boolean {
  return (
    Number.isSafeInteger(level) &&
    level >= 1 &&
    COSMETICS[key].some((choice) => choice.id === id && choice.level <= level)
  );
}
/** Stored metadata is user-editable: allowlist every field and ignore locked/unknown values. */
export function normalizeAppearance(value: unknown, level: number): Appearance {
  const source = record(value) ? value : {};
  return Object.fromEntries(
    COSMETIC_KEYS.map((key) => [
      key,
      isUnlocked(key, source[key], level) ? source[key] : DEFAULT_APPEARANCE[key],
    ]),
  ) as Appearance;
}
/** Unlike tolerant reads, writes reject partial, extra, unknown and locked fields. */
export function parseAppearance(value: unknown, level: number): Appearance | null {
  if (
    !record(value) ||
    Object.keys(value).length !== COSMETIC_KEYS.length ||
    !COSMETIC_KEYS.every(
      (key) => Object.hasOwn(value, key) && isUnlocked(key, value[key], level),
    )
  )
    return null;
  return normalizeAppearance(value, level);
}
export function levelMilestone(level: number): number {
  return [10, 5, 3, 1].find((milestone) => level >= milestone) ?? 1;
}
