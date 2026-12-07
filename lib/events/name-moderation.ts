// Conservative, local name screening. Staff moderation remains the final safeguard.
// Compare whole words rather than substrings of legitimate names.
const blocked = new Set([
  "fuck",
  "fucks",
  "fucker",
  "fuckers",
  "fucking",
  "fuckyou",
  "motherfucker",
  "shit",
  "shits",
  "shitty",
  "shithead",
  "bullshit",
  "asshole",
  "assholes",
  "bitch",
  "bitches",
  "bitching",
  "cunt",
  "cunts",
  "dickhead",
  "cockhead",
  "whore",
  "whores",
  "slut",
  "sluts",
  "porn",
  "porno",
  "pornhub",
  "nigger",
  "niggers",
  "nigga",
  "niggas",
  "faggot",
  "faggots",
  "retard",
  "retarded",
  "kike",
  "kikes",
  "chink",
  "chinks",
  "spic",
  "spics",
  "coon",
  "coons",
  "wetback",
  "wetbacks",
  "tranny",
  "trannies",
  "kill yourself",
  "killyourself",
  "fuk",
  "fucc",
  "fck",
  "phuck",
  "shyt",
  "bich",
  "niggar",
  "n1gger",
]);
const lookalikes: Record<string, string> = {
  а: "a",
  е: "e",
  о: "o",
  р: "p",
  с: "c",
  х: "x",
  і: "i",
  у: "y",
  ѕ: "s",
  к: "k",
  ӏ: "l",
  ı: "i",
  0: "o",
  1: "i",
  3: "e",
  4: "a",
  5: "s",
  7: "t",
  "@": "a",
  $: "s",
};

function normalize(value: string): string {
  return value
    .normalize("NFKD")
    .toLowerCase()
    .replace(/\p{M}/gu, "")
    .replace(/[аеорсхіуѕкӏı013457@$]/gu, (c) => lookalikes[c] ?? c);
}

export function isInappropriateName(firstName: string, lastInitial = ""): boolean {
  const words = normalize(firstName)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);
  const initial = normalize(lastInitial).replace(/[^\p{L}\p{N}]/gu, "");
  // Check separated spellings and a final initial used to complete a blocked word.
  const candidates = [
    ...words,
    words.join(""),
    words.join(" "),
    words.join("") + initial,
  ];
  return candidates.some((word) => blocked.has(word));
}
