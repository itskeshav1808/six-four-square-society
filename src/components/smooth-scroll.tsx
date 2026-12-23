import { useEffect } from "react";
import Lenis from "lenis";
import { INTRO_FINISHED_EVENT, shouldShowIntro } from "@/lib/intro-gate";

/**
 * Cinematic inertial scrolling for the public site. Skipped entirely for
 * reduced-motion users; the page falls back to native scrolling.
 */
export function SmoothScroll() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let stopLenis = () => {};
    const startLenis = () => {
      if (document.documentElement.classList.contains("intro-lock")) return;

      const lenis = new Lenis({
        lerp: 0.11,
        smoothWheel: true,
        wheelMultiplier: 1,
        touchMultiplier: 1.4,
      });

      let raf = 0;
      const loop = (time: number) => {
        lenis.raf(time);
        raf = requestAnimationFrame(loop);
      };
      raf = requestAnimationFrame(loop);
      stopLenis = () => {
        cancelAnimationFrame(raf);
        lenis.destroy();
      };
    };

    if (shouldShowIntro()) {
      window.addEventListener(INTRO_FINISHED_EVENT, startLenis);
      return () => {
        window.removeEventListener(INTRO_FINISHED_EVENT, startLenis);
        stopLenis();
      };
    }

    startLenis();
    return () => stopLenis();
  }, []);

  return null;
}
