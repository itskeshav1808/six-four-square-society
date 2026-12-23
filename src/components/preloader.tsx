import { AnimatePresence, animate, motion, useMotionValue } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import logo from "@/assets/logo-final.png.asset.json";
import { INTRO_FINISHED_EVENT, INTRO_MS, markIntroSeen, shouldShowIntro } from "@/lib/intro-gate";

/**
 * Brand launch intro — the homepage's opening ceremony.
 *
 * 1. Obsidian curtain with a precision gold counter (000 -> 100) while board
 *    coordinates arm around it (Bruno Simon-style preloader).
 * 2. The counter dissolves and the faceted gold-and-wine logo blooms in
 *    (Aimchess-style logo launch).
 * 3. The screen parts — curtains slide away to reveal the live page, the logo
 *    holds one beat, then the intro dissolves.
 *
 * Pure DOM/Framer animation (no WebGL), plays once per session, and is skipped
 * entirely for reduced-motion visitors.
 */
const COUNTER_EASE = [0.65, 0, 0.35, 1] as const;
const PART_EASE = [0.76, 0, 0.24, 1] as const;
const COUNTER_SECONDS = 1.55;
const L_HOLD_MS = 420;
const LAUNCH_AT = COUNTER_SECONDS * 1000 + L_HOLD_MS;

const FILES = "ABCDEFGH";

export default function Preloader() {
  const [enabled] = useState(shouldShowIntro);
  const [phase, setPhase] = useState<"counter" | "launch" | "done">("counter");
  const [lMark, setLMark] = useState(false);
  const [step, setStep] = useState(0);
  const counterRef = useRef<HTMLSpanElement>(null);
  const lineX = useMotionValue(0);

  const coords = useMemo(
    () => Array.from({ length: 24 }, () => `${FILES[Math.floor(Math.random() * 8)]}${1 + Math.floor(Math.random() * 8)}`),
    [],
  );

  useEffect(() => {
    if (!enabled) {
      document.documentElement.classList.remove("intro-lock");
      return;
    }
    document.documentElement.classList.add("intro-lock");
    const launchTimer = window.setTimeout(() => setPhase("launch"), LAUNCH_AT);
    const doneTimer = window.setTimeout(() => {
      markIntroSeen();
      document.documentElement.classList.remove("intro-lock");
      window.dispatchEvent(new Event(INTRO_FINISHED_EVENT));
      setPhase("done");
    }, INTRO_MS);
    const tick = window.setInterval(() => setStep((s) => s + 1), 105);
    const counter = animate(0, 100, {
      duration: COUNTER_SECONDS,
      ease: COUNTER_EASE,
      onUpdate: (v) => {
        if (counterRef.current) {
          counterRef.current.textContent = v >= 100 ? "100" : String(Math.round(v)).padStart(2, "0");
        }
      },
      onComplete: () => setLMark(true),
    });
    const line = animate(lineX, 1, { duration: COUNTER_SECONDS, ease: COUNTER_EASE });
    return () => {
      document.documentElement.classList.remove("intro-lock");
      window.clearTimeout(launchTimer);
      window.clearTimeout(doneTimer);
      window.clearInterval(tick);
      counter.stop();
      line.stop();
    };
  }, [enabled, lineX]);

  if (!enabled) return null;

  const launched = phase === "launch" || phase === "done";
  const coordWindow = [0, 1, 2, 3, 4].map((i) => coords[(step + i * 3) % coords.length]!);

  return (
    <AnimatePresence>
      {phase !== "done" && (
        <motion.div
          key="intro"
          aria-hidden="true"
          className="fixed inset-0 z-[90] overflow-hidden"
          exit={{ opacity: 0 }}
          transition={{ duration: 0.45, ease: "easeOut" }}
        >
          {/* Parting curtains — the obsidian screen splits to reveal the page */}
          <motion.div
            aria-hidden
            className="absolute inset-x-0 top-0 h-[50.5%]"
            style={{ background: "var(--navy)" }}
            initial={{ y: 0 }}
            animate={launched ? { y: "-101%" } : { y: 0 }}
            transition={{ duration: 1, ease: PART_EASE, delay: launched ? 0.6 : 0 }}
          />
          <motion.div
            aria-hidden
            className="absolute inset-x-0 bottom-0 h-[50.5%]"
            style={{ background: "var(--navy)" }}
            initial={{ y: 0 }}
            animate={launched ? { y: "101%" } : { y: 0 }}
            transition={{ duration: 1, ease: PART_EASE, delay: launched ? 0.6 : 0 }}
          />
          {/* Gold seam glowing along the split */}
          <motion.div
            aria-hidden
            className="absolute left-1/2 top-1/2 h-px w-[60vw] -translate-x-1/2 -translate-y-1/2"
            style={{ background: "linear-gradient(90deg, transparent, var(--gold), transparent)" }}
            initial={{ opacity: 0 }}
            animate={launched ? { opacity: [0, 0.9, 0] } : { opacity: 0 }}
            transition={{ duration: 1.1, delay: launched ? 0.55 : 0, times: [0, 0.35, 1] }}
          />

          {/* Act I — the counter */}
          <motion.div
            className="absolute inset-0 grid place-items-center px-6"
            animate={launched ? { opacity: 0, y: -28, filter: "blur(6px)" } : { opacity: 1, y: 0 }}
            transition={{ duration: 0.5, ease: "easeOut" }}
          >
            <div className="flex flex-col items-center">
              <div className="mb-6 flex gap-3 font-mono text-[10px] tracking-[0.4em] text-gold/50 sm:text-[11px]">
                {coordWindow.map((sq, i) => (
                  <motion.span
                    key={`${i}-${step}`}
                    initial={{ opacity: 0.2 }}
                    animate={{ opacity: [0.2, 0.85, 0.35] }}
                    transition={{ duration: 0.32, delay: i * 0.04 }}
                  >
                    {sq}
                  </motion.span>
                ))}
              </div>
              <span
                ref={counterRef}
                className="font-display text-[18vw] leading-none font-semibold tabular-nums text-gold sm:text-8xl"
                style={{ textShadow: "0 0 60px color-mix(in oklab, var(--gold) 35%, transparent)" }}
              >
                00
              </span>
              <div className="relative mt-6 h-5 w-44 sm:w-64">
                <div className="absolute inset-x-0 top-2 h-px rounded-full bg-gold/15" />
                <motion.div
                  className="absolute inset-x-0 top-2 h-px origin-left"
                  style={{ scaleX: lineX, background: "linear-gradient(90deg, var(--gold), transparent)" }}
                />
                <motion.div
                  aria-hidden="true"
                  className="absolute right-0 top-2 h-3 w-px origin-top bg-gold"
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: lMark ? 1 : 0 }}
                  transition={{ duration: 0.22, ease: "easeOut" }}
                />
              </div>
              <p className="mt-5 text-[10px] uppercase tracking-[0.42em] text-muted-foreground/70">
                Arming the board
              </p>
            </div>
          </motion.div>

          {/* Act II — the logo launch */}
          <motion.div
            className="absolute inset-0 grid place-items-center px-4"
            initial={{ opacity: 0 }}
            animate={launched ? { opacity: 1 } : { opacity: 0 }}
            transition={{ duration: 0.6, delay: launched ? 0.15 : 0, ease: "easeOut" }}
          >
            <div className="relative">
              <motion.div
                className="absolute -inset-16 rounded-full blur-3xl"
                style={{
                  background: "radial-gradient(circle, color-mix(in oklab, var(--gold) 24%, transparent), transparent 70%)",
                }}
                initial={{ opacity: 0, scale: 0.7 }}
                animate={launched ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.7 }}
                transition={{ duration: 0.9, delay: launched ? 0.2 : 0, ease: "easeOut" }}
              />
              <motion.img
                src={logo.url}
                alt=""
                className="relative block h-auto w-[min(74vw,24rem)] rounded-lg bg-logo-surface p-1"
                initial={{ opacity: 0, scale: 0.88, y: 10 }}
                animate={launched ? { opacity: 1, scale: 1, y: 0 } : { opacity: 0, scale: 0.88 }}
                transition={{ duration: 0.75, delay: launched ? 0.25 : 0, ease: [0.22, 1, 0.36, 1] }}
                style={{ willChange: "transform, opacity" }}
              />
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
