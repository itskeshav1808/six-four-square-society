import { createFileRoute } from "@tanstack/react-router";
import { useQuery, useSuspenseQuery } from "@tanstack/react-query";
import { useMemo, useState } from "react";
import { ExternalLink, Search, Swords } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { tournamentsQuery } from "@/lib/supabase-queries";

export const Route = createFileRoute("/_public/pairings")({
  head: () => ({
    meta: [
      { title: "Find My Board & Match — 64 Squares Society" },
      { name: "description", content: "Search published tournament pairings by player name and open official pairing results." },
      { property: "og:title", content: "Find My Board & Match — 64 Squares Society" },
      { property: "og:description", content: "Find your board and opponent in published 64 Squares Society pairings." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(tournamentsQuery),
  component: PairingsPage,
});

function PairingsPage() {
  const { data: tournaments } = useSuspenseQuery(tournamentsQuery);
  const initialTournament = tournaments.find((t) => t.status === "ongoing") ?? tournaments[0];
  const [tournamentId, setTournamentId] = useState(initialTournament?.id ?? "");
  const [roundId, setRoundId] = useState("");
  const [search, setSearch] = useState("");
  const selectedTournament = tournaments.find((t) => t.id === tournamentId);

  const { data, isPending, isError } = useQuery({
    queryKey: ["public-pairings-search", tournamentId, roundId],
    enabled: Boolean(tournamentId),
    queryFn: async () => {
      const { data: rounds, error: roundsError } = await supabase
        .from("rounds")
        .select("id,round_number,is_published,is_completed")
        .eq("tournament_id", tournamentId)
        .eq("is_published", true)
        .order("round_number", { ascending: false });
      if (roundsError) throw roundsError;
      const availableRounds = rounds ?? [];
      const currentRound = availableRounds.find((r) => r.id === roundId) ?? availableRounds[0];
      if (!currentRound) return { rounds: availableRounds, pairings: [], selectedRoundId: "" };
      const { data: pairings, error: pairingsError } = await supabase
        .from("pairings")
        .select("id,board_number,result,white_player_id,black_player_id,white:players!pairings_white_player_id_fkey(id,full_name,slug),black:players!pairings_black_player_id_fkey(id,full_name,slug)")
        .eq("round_id", currentRound.id)
        .order("board_number", { ascending: true });
      if (pairingsError) throw pairingsError;
      return { rounds: availableRounds, pairings: pairings ?? [], selectedRoundId: currentRound.id };
    },
  });

  const visiblePairings = useMemo(() => {
    const needle = search.trim().normalize("NFKD").replace(/[\u0300-\u036f]/g, "").toLowerCase();
    if (!needle) return [];
    return (data?.pairings ?? []).flatMap((pairing: any) => {
      const white = Array.isArray(pairing.white) ? pairing.white[0] : pairing.white;
      const black = Array.isArray(pairing.black) ? pairing.black[0] : pairing.black;
      const matches = [
        ...(white?.full_name?.toLowerCase().includes(needle) ? [{ player: white, opponent: black, color: "White" }] : []),
        ...(black?.full_name?.toLowerCase().includes(needle) ? [{ player: black, opponent: white, color: "Black" }] : []),
      ];
      return matches.map((match) => ({ ...match, board: pairing.board_number, result: pairing.result }));
    });
  }, [data?.pairings, search]);

  return (
    <div className="mx-auto max-w-5xl px-4 py-12 sm:px-6 lg:px-8">
      <div className="flex items-center gap-3 text-gold"><Swords size={20} /><span className="text-xs uppercase tracking-[0.2em]">Official tournament pairings</span></div>
      <h1 className="mt-3 font-display text-4xl font-semibold">Find My Board &amp; Match</h1>
      <p className="mt-2 max-w-2xl text-muted-foreground">Choose an event and round, then search your name to find your board and opponent.</p>

      <div className="mt-8 grid gap-3 sm:grid-cols-2">
        <label className="text-sm">Tournament
          <select value={tournamentId} onChange={(event) => { setTournamentId(event.target.value); setRoundId(""); }} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2.5">
            {tournaments.map((tournament) => <option key={tournament.id} value={tournament.id}>{tournament.name}</option>)}
          </select>
        </label>
        <label className="text-sm">Published round
          <select value={data?.selectedRoundId ?? roundId} onChange={(event) => setRoundId(event.target.value)} disabled={!data?.rounds.length} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2.5 disabled:opacity-60">
            {(data?.rounds ?? []).map((round) => <option key={round.id} value={round.id}>Round {round.round_number}{round.is_completed ? " · complete" : ""}</option>)}
          </select>
        </label>
      </div>

      <label className="relative mt-5 block">
        <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
        <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search player name" className="w-full rounded-lg border border-input bg-background py-3 pl-10 pr-3" />
      </label>

      {selectedTournament?.pairing_url && isSafePairingUrl(selectedTournament.pairing_url) && (
        <a href={selectedTournament.pairing_url} target="_blank" rel="noreferrer" className="mt-4 inline-flex items-center gap-2 text-sm text-primary hover:underline">
          View official pairings{selectedTournament.pairing_provider ? ` on ${selectedTournament.pairing_provider}` : ""}<ExternalLink size={14} />
        </a>
      )}

      {isPending && <p className="mt-8 text-sm text-muted-foreground">Loading published rounds…</p>}
      {isError && <p role="alert" className="mt-8 text-sm text-destructive">Could not load pairings right now. Please try again.</p>}
      {!isPending && !isError && data?.rounds.length === 0 && <p className="mt-8 border-t border-border py-6 text-sm text-muted-foreground">Pairings have not been published for this event yet.</p>}
      {!isPending && !isError && Boolean(data?.rounds.length) && search.trim() && (
        visiblePairings.length ? (
          <div className="mt-6 divide-y divide-border border-y border-border">
            {visiblePairings.map((match, index) => (
              <div key={`${match.player.id}-${match.board}-${index}`} className="grid grid-cols-[5rem_1fr] gap-4 py-4 sm:grid-cols-[6rem_1fr_1fr]">
                <div><div className="text-xs uppercase text-muted-foreground">Board</div><div className="mt-1 font-display text-2xl">{match.board ?? "—"}</div></div>
                <div><div className="text-xs uppercase text-muted-foreground">You play</div><div className="mt-1 font-medium">{match.color}</div></div>
                <div className="col-span-2 sm:col-span-1"><div className="text-xs uppercase text-muted-foreground">Opponent</div><div className="mt-1 font-medium">{match.opponent?.full_name ?? "Bye"}</div>{match.result && <div className="mt-1 text-xs text-muted-foreground">Result: {match.result}</div>}</div>
              </div>
            ))}
          </div>
        ) : <p className="mt-6 text-sm text-muted-foreground">No player with that name was found in this round.</p>
      )}
    </div>
  );
}

function isSafePairingUrl(value: string): boolean {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}