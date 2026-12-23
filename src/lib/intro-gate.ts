/**
 * Session-scoped intro gate for the brand-launch preloader.
 * Client-only values; every export guards browser globals so SSR stays safe.
 */
export const INTRO_FLAG = "sqs_intro_seen";
export const INTRO_FINISHED_EVENT = "sqs:intro-finished";
/** Counter, the completed L-shaped mark, logo launch, and curtain reveal. */
export const INTRO_MS = 3920;

export function shouldShowIntro(): boolean {
  if (typeof window === "undefined") return false;
  try {
    if (sessionStorage.getItem(INTRO_FLAG)) return false;
    return !window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  } catch {
    return false;
  }
}

export function markIntroSeen() {
  try {
    sessionStorage.setItem(INTRO_FLAG, "1");
  } catch {
    /* private mode — the intro simply replays next visit */
  }
}

/**
 * Extra delay (ms) homepage entrance animations should wait so they begin as
 * the launch screen parts. 0 once the intro has played this session.
 */
export function introDelayMs(): number {
  return shouldShowIntro() ? INTRO_MS : 0;
}
