import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type FidePlayer = {
  name: string;
  federation: string | null;
  title: string | null;
  standard: number | null;
  rapid: number | null;
  blitz: number | null;
};

async function fetchFideOnce(id: string, timeoutMs: number): Promise<FidePlayer | null> {
  try {
    const res = await fetch(`https://lichess.org/api/fide/player/${id}`, {
      signal: AbortSignal.timeout(timeoutMs),
      headers: { Accept: "application/json" },
    });
    if (!res.ok) return null;
    const j: any = await res.json();
    if (!j?.name) return null;
    return {
      name: String(j.name),
      federation: j.federation ?? null,
      title: j.title ?? null,
      standard: typeof j.standard === "number" ? j.standard : null,
      rapid: typeof j.rapid === "number" ? j.rapid : null,
      blitz: typeof j.blitz === "number" ? j.blitz : null,
    };
  } catch {
    return null;
  }
}

/**
 * Looks up a FIDE ID via Lichess's public FIDE mirror. Never throws; returns
 * null when unknown/slow. The mirror rate-limits and occasionally drops
 * requests, so we retry with a longer timeout before giving up — this is what
 * lifts the hit rate from ~50% to 90%+.
 */
export const lookupFide = createServerFn({ method: "GET" })
  .inputValidator((d) => z.object({ id: z.string().regex(/^\d{4,10}$/) }).parse(d))
  .handler(async ({ data }): Promise<FidePlayer | null> => {
    const first = await fetchFideOnce(data.id, 6000);
    if (first) return first;
    // Brief pause, then one retry with a generous timeout.
    await new Promise((r) => setTimeout(r, 800));
    return fetchFideOnce(data.id, 9000);
  });
