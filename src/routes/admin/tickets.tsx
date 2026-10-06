import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useMemo, useState } from "react";
import { Search, Ticket, CheckCircle2, Clock3, CircleDollarSign } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { RegistrationTicketActions } from "@/components/admin/registration-ticket-actions";

export const Route = createFileRoute("/admin/tickets")({ component: TicketControlCenter });

function TicketControlCenter() {
  const [rows, setRows] = useState<any[]>([]);
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [tournamentId, setTournamentId] = useState("");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");

  const load = async () => {
    const { data } = await supabase
      .from("registrations")
      .select("id, status, payment_status, created_at, player:players(full_name, contact:player_private(phone)), tournament:tournaments(id, name), category:tournament_categories(name)")
      .eq("is_draft", false)
      .is("batch_id", null)
      .order("created_at", { ascending: false });
    setRows(data ?? []);
  };

  useEffect(() => {
    void load();
    void supabase.from("tournaments").select("id,name").order("created_at", { ascending: false }).then(({ data }) => setTournaments(data ?? []));
    const channel = supabase.channel("admin_ticket_control")
      .on("postgres_changes", { event: "*", schema: "public", table: "registrations" }, () => void load())
      .subscribe();
    return () => { void supabase.removeChannel(channel); };
  }, []);

  const visible = useMemo(() => rows.filter((row) => {
    if (tournamentId && row.tournament?.id !== tournamentId) return false;
    const ready = row.status === "approved" && row.payment_status === "verified";
    if (status === "ready" && !ready) return false;
    if (status === "pending" && ready) return false;
    if (query) {
      const playerName = row.player?.full_name ?? "";
      const phone = row.player?.contact?.phone ?? "";
      if (!`${playerName} ${phone}`.toLowerCase().includes(query.trim().toLowerCase())) return false;
    }
    return true;
  }), [rows, tournamentId, query, status]);

  const readyCount = rows.filter((row) => row.status === "approved" && row.payment_status === "verified").length;
  const pendingCount = rows.length - readyCount;

  return (
    <div className="p-5 sm:p-8">
      <div className="mb-7 flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex items-center gap-2 text-gold"><Ticket size={17} /><span className="text-xs uppercase tracking-[0.18em]">Admin operations</span></div>
          <h1 className="mt-2 font-display text-3xl font-semibold">Ticket Control Center</h1>
          <p className="mt-1 max-w-2xl text-sm text-muted-foreground">Issue and share approved entry tickets, or reset a participant’s password without looking up their mobile number publicly.</p>
        </div>
      </div>

      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground"><Ticket size={15} />Tickets ready</div><div className="mt-2 font-display text-3xl">{readyCount}</div></div>
        <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground"><Clock3 size={15} />Awaiting approval or payment</div><div className="mt-2 font-display text-3xl">{pendingCount}</div></div>
        <div className="rounded-xl border border-border bg-card p-4"><div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted-foreground"><CircleDollarSign size={15} />All registrations</div><div className="mt-2 font-display text-3xl">{rows.length}</div></div>
      </div>

      <div className="mb-4 flex flex-wrap gap-2">
        <div className="relative min-w-[220px] flex-1">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input aria-label="Search participant" placeholder="Search participant name or mobile…" value={query} onChange={(event) => setQuery(event.target.value)} className="w-full rounded-lg border border-input bg-background py-2 pl-9 pr-3 text-sm" />
        </div>
        <select aria-label="Filter by tournament" value={tournamentId} onChange={(event) => setTournamentId(event.target.value)} className="rounded-lg border border-input bg-background px-3 text-sm">
          <option value="">All tournaments</option>
          {tournaments.map((tournament) => <option key={tournament.id} value={tournament.id}>{tournament.name}</option>)}
        </select>
        <select aria-label="Filter ticket status" value={status} onChange={(event) => setStatus(event.target.value)} className="rounded-lg border border-input bg-background px-3 text-sm">
          <option value="all">All registrations</option><option value="ready">Tickets ready</option><option value="pending">Not ready</option>
        </select>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-border bg-card">
        <table className="w-full text-left text-sm">
          <thead className="bg-muted/50 text-xs uppercase text-muted-foreground"><tr>
            <th className="px-4 py-3">Participant</th><th className="px-4 py-3">Tournament</th><th className="px-4 py-3">Entry status</th><th className="px-4 py-3">Ticket controls</th>
          </tr></thead>
          <tbody>
            {visible.map((row) => {
              const player = Array.isArray(row.player) ? row.player[0] : row.player;
              const ready = row.status === "approved" && row.payment_status === "verified";
              return <tr key={row.id} className="border-t border-border">
                <td className="px-4 py-3"><div className="font-medium">{player?.full_name ?? "Participant"}</div><div className="text-xs text-muted-foreground">{player?.contact?.phone ?? "No mobile on record"}</div></td>
                <td className="px-4 py-3"><div>{row.tournament?.name ?? "Tournament"}</div><div className="text-xs text-muted-foreground">{row.category?.name ?? "Open entry"}</div></td>
                <td className="px-4 py-3"><span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs ${ready ? "bg-success/10 text-success" : "bg-warning/10 text-warning"}`}>{ready ? <CheckCircle2 size={13} /> : <Clock3 size={13} />}{ready ? "Ticket ready" : `${row.status} · ${row.payment_status}`}</span></td>
                <td className="px-4 py-3"><RegistrationTicketActions registrationId={row.id} playerName={player?.full_name ?? "Participant"} phone={player?.contact?.phone} ticketReady={ready} /></td>
              </tr>;
            })}
            {visible.length === 0 && <tr><td colSpan={4} className="px-4 py-12 text-center text-muted-foreground">No registrations match these filters.</td></tr>}
          </tbody>
        </table>
      </div>
      <p className="mt-3 text-xs text-muted-foreground">Ticket links and WhatsApp sharing appear only after both approval and payment verification. Password resets are private admin actions; share temporary passwords directly with the participant.</p>
    </div>
  );
}