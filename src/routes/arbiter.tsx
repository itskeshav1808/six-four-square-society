import { createFileRoute, Link } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useEffect, useMemo, useState } from "react";
import * as XLSX from "xlsx";
import { Download, ExternalLink, LogOut, RefreshCw } from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "@/lib/auth-context";
import { getArbiterRoster, getMyArbiterTournaments } from "@/lib/arbiter.functions";

type Tournament = { id: string; name?: string; start_date?: string; pairing_provider?: string | null; pairing_url?: string | null };
type Roster = {
  displayName: string;
  visibleFields: string[];
  tournament: { name?: string; start_date?: string; pairing_provider?: string | null; pairing_url?: string | null } | null;
  rows: Array<Record<string, string | number>>;
};

const FIELD_LABELS: Record<string, string> = {
  full_name: "Player name",
  fide_id: "FIDE ID",
  rating: "Rating",
  gender: "Gender",
  dob: "Birth year",
  city: "City",
  state: "State",
  school: "Club / School",
  cda_id: "CDA ID",
};

export const Route = createFileRoute("/arbiter")({
  head: () => ({
    meta: [
      { title: "Arbiter Portal — 64 Squares Society" },
      { name: "description", content: "Restricted tournament player rosters for assigned 64 Squares Society arbiters." },
      { property: "og:title", content: "Arbiter Portal — 64 Squares Society" },
      { property: "og:description", content: "View the approved roster for tournaments assigned to you." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ArbiterPortal,
});

function ArbiterPortal() {
  const { user, role, loading, signOut } = useAuth();
  const listTournaments = useServerFn(getMyArbiterTournaments);
  const loadRoster = useServerFn(getArbiterRoster);
  const [tournaments, setTournaments] = useState<Tournament[]>([]);
  const [tournamentId, setTournamentId] = useState("");
  const [roster, setRoster] = useState<Roster | null>(null);
  const [category, setCategory] = useState("all");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (!user || role !== "arbiter") return;
    listTournaments().then((items) => {
      setTournaments(items);
      setTournamentId((current) => current || items[0]?.id || "");
    }).catch((error) => toast.error(error instanceof Error ? error.message : "Could not load your assigned tournaments."));
  }, [user, role, listTournaments]);

  useEffect(() => {
    if (!tournamentId || role !== "arbiter") return;
    setBusy(true);
    loadRoster({ data: { tournamentId } })
      .then((data) => { setRoster(data as Roster); setCategory("all"); })
      .catch((error) => { setRoster(null); toast.error(error instanceof Error ? error.message : "Could not load the roster."); })
      .finally(() => setBusy(false));
  }, [tournamentId, role, loadRoster]);

  const categories = useMemo(() => [...new Set(roster?.rows.map((row) => String(row.category ?? "")).filter(Boolean) ?? [])], [roster]);
  const visibleRows = useMemo(() => roster?.rows.filter((row) => category === "all" || row.category === category) ?? [], [roster, category]);

  const exportRoster = () => {
    if (!roster) return;
    const fields = roster.visibleFields;
    const rows = visibleRows.map((row) => ({
      Category: row.category ?? "",
      ...Object.fromEntries(fields.map((field) => [FIELD_LABELS[field] ?? field, row[field] ?? ""])),
    }));
    const workbook = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(workbook, XLSX.utils.json_to_sheet(rows), "Approved Players");
    XLSX.writeFile(workbook, `arbiter_roster_${Date.now()}.xlsx`);
  };

  if (loading) return <div className="min-h-screen flex items-center justify-center text-muted-foreground">Loading…</div>;
  if (!user) return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-display text-3xl font-semibold">Arbiter Portal</h1>
      <p className="text-sm text-muted-foreground">Sign in with the tournament account provided by the organizer.</p>
      <Link to="/auth" search={{ next: "/arbiter" }} className="rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground">Sign in</Link>
    </main>
  );
  if (role !== "arbiter") return (
    <main className="min-h-screen flex flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-display text-3xl font-semibold">Access restricted</h1>
      <p className="max-w-md text-sm text-muted-foreground">This account has not been assigned as an arbiter. Contact the tournament organizer.</p>
      <Link to="/" className="rounded-lg border border-border px-4 py-2 text-sm">Back home</Link>
    </main>
  );

  return (
    <main className="min-h-screen bg-background">
      <header className="flex flex-wrap items-center justify-between gap-4 border-b border-border px-4 py-4 sm:px-8">
        <div>
          <p className="text-xs uppercase text-muted-foreground">64 Squares Society</p>
          <h1 className="font-display text-2xl font-semibold">Arbiter Portal</h1>
        </div>
        <button onClick={() => void signOut()} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"><LogOut size={15} />Sign out</button>
      </header>

      <section className="mx-auto max-w-7xl px-4 py-6 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-5">
          <div>
            <label htmlFor="arbiter-tournament" className="mb-1 block text-xs text-muted-foreground">Assigned tournament</label>
            <select id="arbiter-tournament" value={tournamentId} onChange={(event) => setTournamentId(event.target.value)} className="min-w-64 rounded-lg border border-input bg-background px-3 py-2 text-sm">
              {tournaments.map((tournament) => <option key={tournament.id} value={tournament.id}>{tournament.name ?? "Tournament"}</option>)}
            </select>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {roster?.tournament?.pairing_url && <a href={roster.tournament.pairing_url} target="_blank" rel="noreferrer" className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm"><ExternalLink size={15} />{roster.tournament.pairing_provider || "Official pairings"}</a>}
            <button onClick={() => tournamentId && loadRoster({ data: { tournamentId } }).then((data) => setRoster(data as Roster)).catch((error) => toast.error(error instanceof Error ? error.message : "Could not refresh the roster."))} disabled={busy || !tournamentId} className="inline-flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm disabled:opacity-50"><RefreshCw size={15} />Refresh</button>
            <button onClick={exportRoster} disabled={!roster || visibleRows.length === 0} className="inline-flex items-center gap-2 rounded-lg bg-primary px-3 py-2 text-sm text-primary-foreground disabled:opacity-50"><Download size={15} />Export Excel</button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 py-4">
          <div>
            <div className="font-medium">{roster?.tournament?.name ?? "Your roster"}</div>
            <div className="text-sm text-muted-foreground">{busy ? "Loading approved players…" : `${visibleRows.length} approved player${visibleRows.length === 1 ? "" : "s"}`}</div>
          </div>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">Category
            <select value={category} onChange={(event) => setCategory(event.target.value)} className="rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground">
              <option value="all">All categories</option>
              {categories.map((name) => <option key={name} value={name}>{name}</option>)}
            </select>
          </label>
        </div>

        <div className="overflow-x-auto border-y border-border">
          <table className="w-full min-w-max text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr>
                <th className="px-3 py-3 text-left">Category</th>
                {(roster?.visibleFields ?? []).map((field) => <th key={field} className="px-3 py-3 text-left">{FIELD_LABELS[field] ?? field}</th>)}
              </tr>
            </thead>
            <tbody>
              {visibleRows.map((row, index) => <tr key={`${row.full_name}-${index}`} className="border-t border-border">
                <td className="px-3 py-2">{row.category}</td>
                {(roster?.visibleFields ?? []).map((field) => <td key={field} className="px-3 py-2">{row[field] ?? "—"}</td>)}
              </tr>)}
              {!busy && visibleRows.length === 0 && <tr><td colSpan={(roster?.visibleFields.length ?? 0) + 1} className="px-4 py-12 text-center text-muted-foreground">{tournaments.length ? "No approved players in this category yet." : "No tournaments have been assigned to this account."}</td></tr>}
            </tbody>
          </table>
        </div>
      </section>
    </main>
  );
}