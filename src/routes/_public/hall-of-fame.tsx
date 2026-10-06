import { createFileRoute, Link } from "@tanstack/react-router";
import { useSuspenseQuery } from "@tanstack/react-query";
import { format } from "date-fns";
import { Medal, Trophy } from "lucide-react";
import { hallOfFameQuery } from "@/lib/supabase-queries";

export const Route = createFileRoute("/_public/hall-of-fame")({
  head: ({ loaderData }: { loaderData?: any }) => {
    const cover = loaderData?.find((event: any) => isHttpsUrl(event.cover_image_url))?.cover_image_url;
    return {
      meta: [
        { title: "Hall of Fame & Past Tournaments — 64 Squares Society" },
        { name: "description", content: "Celebrate tournament champions and explore completed 64 Squares Society events." },
        { property: "og:title", content: "Hall of Fame & Past Tournaments — 64 Squares Society" },
        { property: "og:description", content: "Tournament champions and past editions from 64 Squares Society." },
        { property: "og:type", content: "website" },
        { name: "twitter:card", content: "summary_large_image" },
        ...(cover ? [{ property: "og:image", content: cover }, { name: "twitter:image", content: cover }] : []),
      ],
    };
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(hallOfFameQuery),
  component: HallOfFamePage,
  errorComponent: () => <div className="p-16 text-center">Past tournament results could not be loaded. Please try again later.</div>,
  notFoundComponent: () => <div className="p-16 text-center">Past tournament not found.</div>,
});

function HallOfFamePage() {
  const { data: events } = useSuspenseQuery(hallOfFameQuery);
  const featuredWinner = events.find((event) => event.podium.length > 0)?.podium[0];

  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:px-8">
      <header className="border-b border-border pb-8">
        <div className="flex items-center gap-3 text-gold"><Trophy size={20} /><span className="text-xs uppercase tracking-[0.2em]">The Society’s champions</span></div>
        <h1 className="mt-3 font-display text-4xl font-semibold">Hall of Fame</h1>
        <p className="mt-2 max-w-2xl text-muted-foreground">The players who made their mark, and the tournament editions where they did it.</p>
      </header>

      {featuredWinner && (
        <section className="grid gap-8 border-b border-border py-10 md:grid-cols-[1fr_1.1fr] md:items-center">
          {isHttpsUrl(events.find((event) => event.podium.length > 0)?.cover_image_url) ? (
            <img src={events.find((event) => event.podium.length > 0)?.cover_image_url ?? ""} alt="Featured past tournament" className="aspect-[16/9] w-full object-cover" />
          ) : (
            <div className="flex aspect-[16/9] items-center justify-center border border-border bg-muted/30 text-gold"><Trophy size={44} strokeWidth={1} /></div>
          )}
          <div>
            <div className="text-xs uppercase tracking-[0.18em] text-gold">Most recent champion</div>
            <h2 className="mt-3 font-display text-3xl font-semibold">{featuredWinner.player?.full_name ?? "Champion"}</h2>
            <p className="mt-2 text-muted-foreground">{events.find((event) => event.podium.length > 0)?.name}</p>
            {featuredWinner.player?.slug && <Link to="/players/$slug" params={{ slug: featuredWinner.player.slug }} className="mt-4 inline-flex text-sm text-primary hover:underline">View player profile</Link>}
          </div>
        </section>
      )}

      <section className="pt-8">
        <div className="flex flex-wrap items-end justify-between gap-3 border-b border-border pb-4">
          <div>
            <h2 className="font-display text-2xl font-semibold">Past editions</h2>
            <p className="mt-1 text-sm text-muted-foreground">Completed tournaments and their published top results.</p>
          </div>
          <span className="text-xs text-muted-foreground">{events.length} {events.length === 1 ? "edition" : "editions"}</span>
        </div>

        {events.length === 0 ? (
          <div className="py-10 text-sm text-muted-foreground">Completed tournaments and champion results will appear here.</div>
        ) : (
          <div className="divide-y divide-border">
            {events.map((event) => (
              <article key={event.id} className="grid gap-6 py-7 md:grid-cols-[minmax(12rem,0.8fr)_1.2fr]">
                <div>
                  <div className="text-xs uppercase tracking-[0.14em] text-muted-foreground">{format(new Date(event.start_date), "MMMM yyyy")}</div>
                  <h3 className="mt-2 font-display text-2xl font-semibold">{event.name}</h3>
                  <p className="mt-2 text-sm text-muted-foreground">{[event.venue, event.city].filter(Boolean).join(" · ")}</p>
                  <Link to="/tournaments/$slug" params={{ slug: event.slug }} className="mt-4 inline-flex text-sm text-primary hover:underline">Event details</Link>
                </div>
                {event.podium.length > 0 ? (
                  <ol className="grid gap-2 sm:grid-cols-3">
                    {event.podium.map((entry) => {
                      const player = Array.isArray(entry.player) ? entry.player[0] : entry.player;
                      return (
                        <li key={entry.id} className="border-l-2 border-gold/50 px-4 py-2">
                          <div className="flex items-center gap-2 text-xs uppercase text-gold"><Medal size={14} />{rankLabel(entry.rank)}</div>
                          {player?.slug ? (
                            <Link to="/players/$slug" params={{ slug: player.slug }} className="mt-2 block font-medium hover:text-gold">{player.full_name}</Link>
                          ) : <div className="mt-2 font-medium">{player?.full_name ?? "—"}</div>}
                          <div className="mt-1 text-xs text-muted-foreground">{entry.points ?? "—"} points</div>
                        </li>
                      );
                    })}
                  </ol>
                ) : (
                  <p className="self-center text-sm text-muted-foreground">Final standings have not been added yet.</p>
                )}
              </article>
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

function rankLabel(rank: number | null): string {
  if (rank === 1) return "Champion";
  if (rank === 2) return "Runner-up";
  if (rank === 3) return "Third place";
  return `Rank ${rank ?? "—"}`;
}

function isHttpsUrl(value: string | null | undefined): boolean {
  if (!value) return false;
  try {
    return new URL(value).protocol === "https:";
  } catch {
    return false;
  }
}