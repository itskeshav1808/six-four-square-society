import { useEffect, useState } from "react";
import { BadgeCheck, Loader2, RotateCcw } from "lucide-react";
import { lookupFide, type FidePlayer } from "@/lib/fide.functions";

/**
 * Non-blocking FIDE ID check. Shows a gold badge when found; on failure asks
 * the player to re-check the ID and offers a retry, then (via onGiveUp) lets
 * the parent unlock manual rating entry as a rare fallback.
 */
export function FideBadge({
  fideId,
  onFound,
  onGiveUp,
}: {
  fideId: string;
  onFound: (rating: number) => void;
  onGiveUp?: () => void;
}) {
  const [state, setState] = useState<"idle" | "loading" | "found" | "none">("idle");
  const [p, setP] = useState<FidePlayer | null>(null);
  const [attempt, setAttempt] = useState(0);
  const id = fideId.trim();

  useEffect(() => {
    if (!/^\d{4,10}$/.test(id)) { setState("idle"); setP(null); return; }
    let cancelled = false;
    setState("loading");
    const t = setTimeout(async () => {
      const r = await lookupFide({ data: { id } }).catch(() => null);
      if (cancelled) return;
      setP(r);
      setState(r ? "found" : "none");
      const best = r?.standard ?? r?.rapid ?? r?.blitz;
      if (best) onFound(best);
    }, 600);
    return () => { cancelled = true; clearTimeout(t); };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, attempt]);

  if (state === "loading") return <div className="mt-1 flex items-center gap-1 text-xs text-muted-foreground"><Loader2 size={12} className="animate-spin" />Checking FIDE records…</div>;
  if (state === "none") {
    return (
      <div className="mt-2 rounded-lg border border-warning/50 bg-warning/10 p-2.5 text-xs">
        <div className="font-medium text-foreground">We couldn't find this FIDE ID.</div>
        <div className="mt-0.5 text-muted-foreground">Please double-check and rewrite your 6–9 digit FIDE ID — a single wrong digit is the usual cause.</div>
        <div className="mt-2 flex gap-2">
          <button type="button" onClick={() => setAttempt((a) => a + 1)} className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md border border-border text-xs font-medium">
            <RotateCcw size={12} />Try again
          </button>
          {onGiveUp && (
            <button type="button" onClick={onGiveUp} className="px-2.5 py-1 rounded-md text-xs text-muted-foreground underline underline-offset-2">
              My ID is correct — enter rating manually
            </button>
          )}
        </div>
      </div>
    );
  }
  if (state !== "found" || !p) return <div className="mt-1 text-xs text-muted-foreground">Enter your FIDE ID and we'll fetch your rating automatically.</div>;
  return (
    <div className="mt-2 rounded-lg border border-gold/50 bg-gold/10 p-2.5 text-xs">
      <div className="flex items-center gap-1.5 font-semibold text-gold"><BadgeCheck size={14} />FIDE verified</div>
      <div className="mt-1 font-medium text-foreground">{p.title ? `${p.title} ` : ""}{p.name}{p.federation ? ` · ${p.federation}` : ""}</div>
      <div className="mt-0.5 text-muted-foreground">
        Standard {p.standard ?? "—"} · Rapid {p.rapid ?? "—"} · Blitz {p.blitz ?? "—"}
      </div>
    </div>
  );
}
