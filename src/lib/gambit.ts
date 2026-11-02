/**
 * Grandmaster's Gambit — one-time checkout game state + copy.
 * Pure session storage: a participant can play (or skip) the game exactly once
 * per browser session, and the won discount is remembered until payment clears.
 */

export const GAMBIT_DISCOUNT = 200;

const STATUS_KEY = "sqs_gambit_status";
const AMOUNT_KEY = "sqs_gambit_amount";

export type GambitStatus = "unplayed" | "skipped" | "claimed";

export function readGambitStatus(): GambitStatus {
  if (typeof window === "undefined") return "unplayed";
  const v = window.sessionStorage.getItem(STATUS_KEY);
  return v === "skipped" || v === "claimed" ? v : "unplayed";
}

export function saveGambitStatus(status: Exclude<GambitStatus, "unplayed">) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(STATUS_KEY, status);
}

export function readGambitDiscount(): number {
  if (typeof window === "undefined") return 0;
  const n = Number(window.sessionStorage.getItem(AMOUNT_KEY));
  return Number.isFinite(n) && n > 0 ? Math.round(n) : 0;
}

export function saveGambitDiscount(amount: number) {
  if (typeof window === "undefined") return;
  window.sessionStorage.setItem(AMOUNT_KEY, String(Math.max(0, Math.round(amount))));
}

/** Called once a payment goes through so the next registration can play again. */
export function clearGambit() {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem(STATUS_KEY);
  window.sessionStorage.removeItem(AMOUNT_KEY);
}

export function pick<T>(arr: readonly T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

/** Lines the escaping Queen shouts as she bolts. */
export const ESCAPE_QUOTES = [
  "Looks like that was a checkmate!",
  "64% OFF just resigned!",
  "Even Magnus couldn't catch this one!",
  "You really thought we'd give you 64%? 😂",
  "Are you sure you're a chess player? You just lost the Queen!",
  "The Queen has better things to do.",
  "Your dreams were valid. Your luck wasn't.",
] as const;

/** Tickers shown while the boxes shuffle. */
export const SHUFFLE_TICKERS = [
  "Shhh… the gifts are discussing your fate.",
  "Stop staring! You're making them nervous.",
] as const;

export const ESCAPE_TICKER = "Something suspicious is happening...";

/** Tickers for the two-box selection stage. */
export const SELECT_TICKER_1 = "Budget approved for only two gifts!";
export const SELECT_TICKER_2 = "Your fate is now in your hands.";

/** Shown when the ₹100 box quietly upgrades to ₹200. */
export const UPGRADE_QUOTES = [
  "Your luck wasn't with you but we are.",
  "At 64 Squares Society, we believe in second chances!",
  "The box disappointed you. We won't.",
  "You made the wrong move. We corrected it!",
  "Your luck chose ₹100. We chose ₹200. 😂",
] as const;

export const SYSTEM_MODAL = {
  title: "SYSTEM NOTIFICATION",
  app: "Queen.exe",
  body: "Queen.exe has stopped responding",
  reason: "Reason: 64% discount was too expensive for the organisers.",
} as const;
