import { useEffect, useRef } from "react";

type Ripple = { x: number; y: number; started: number };

const RIPPLE_LIFETIME = 1250;
const MAX_RIPPLES = 7;

/** A quiet, touch-aware gold ripple layer. It never captures input or scroll. */
export function LivingCanvas() {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    const context = canvas?.getContext("2d");
    if (!canvas || !context || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let frame = 0;
    let lastMove = 0;
    let ripples: Ripple[] = [];
    let pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
    const gold = getComputedStyle(document.documentElement).getPropertyValue("--gold").trim() || "#d4af37";

    const resize = () => {
      pixelRatio = Math.min(window.devicePixelRatio || 1, 1.5);
      canvas.width = Math.round(window.innerWidth * pixelRatio);
      canvas.height = Math.round(window.innerHeight * pixelRatio);
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    };

    const paint = (time: number) => {
      frame = 0;
      context.clearRect(0, 0, window.innerWidth, window.innerHeight);
      ripples = ripples.filter((ripple) => time - ripple.started < RIPPLE_LIFETIME);

      for (const ripple of ripples) {
        const progress = Math.min(1, (time - ripple.started) / RIPPLE_LIFETIME);
        context.strokeStyle = gold;
        context.lineWidth = 0.8;
        context.globalAlpha = (1 - progress) * 0.2;
        for (let ring = 0; ring < 2; ring += 1) {
          const radius = Math.max(1, 4 + progress * 96 - ring * 22);
          context.beginPath();
          context.arc(ripple.x, ripple.y, radius, 0, Math.PI * 2);
          context.stroke();
        }
      }

      context.globalAlpha = 1;
      if (ripples.length > 0) frame = window.requestAnimationFrame(paint);
    };

    const addRipple = (x: number, y: number, now: number) => {
      ripples.push({ x, y, started: now });
      if (ripples.length > MAX_RIPPLES) ripples = ripples.slice(-MAX_RIPPLES);
      if (!frame) frame = window.requestAnimationFrame(paint);
    };

    const onMove = (event: PointerEvent) => {
      const now = performance.now();
      if (now - lastMove < 180) return;
      lastMove = now;
      addRipple(event.clientX, event.clientY, now);
    };
    const onDown = (event: PointerEvent) => addRipple(event.clientX, event.clientY, performance.now());

    resize();
    window.addEventListener("resize", resize, { passive: true });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });

    return () => {
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerdown", onDown);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[1] h-full w-full opacity-60 mix-blend-screen"
    />
  );
}