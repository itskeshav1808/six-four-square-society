import { createFileRoute } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Radio, Users, CheckCircle2, PlayCircle, Upload } from "lucide-react";
import * as XLSX from "xlsx";

export const Route = createFileRoute("/admin/control-center")({
  component: ControlCenter,
});

function ControlCenter() {
  const [tournaments, setTournaments] = useState<any[]>([]);
  const [tid, setTid] = useState<string>("");
  const [stats, setStats] = useState<any>({ total: 0, checkedIn: 0, players: [] });
  const [rounds, setRounds] = useState<any[]>([]);

  useEffect(() => {
    supabase.from("tournaments").select("id,name,status").in("status", ["published", "ongoing"]).then(({ data }) => {
      setTournaments(data ?? []);
      if (data?.[0]) setTid(data[0].id);
    });
  }, []);

  const load = async () => {
    if (!tid) return;
    const { data: regs } = await supabase.from("registrations").select("id,checkin_status,checked_in_at,player:players(full_name,city)").eq("tournament_id", tid).eq("status", "approved");
    const total = regs?.length ?? 0;
    const checkedIn = regs?.filter((r: any) => r.checkin_status === "checked_in").length ?? 0;
    setStats({ total, checkedIn, players: regs ?? [] });
    const { data: rs } = await supabase.from("rounds").select("*").eq("tournament_id", tid).order("round_number");
    setRounds(rs ?? []);
  };
  useEffect(() => { load(); }, [tid]);

  useEffect(() => {
    if (!tid) return;
    const ch = supabase.channel(`cc_${tid}`).on("postgres_changes", { event: "*", schema: "public", table: "registrations", filter: `tournament_id=eq.${tid}` }, load).subscribe();
    return () => { supabase.removeChannel(ch); };
  }, [tid]);

  const addRound = async () => {
    const next = (rounds[rounds.length - 1]?.round_number ?? 0) + 1;
    await supabase.from("rounds").insert({ tournament_id: tid, round_number: next });
    toast.success(`Round ${next} added`);
    load();
  };
  const toggleRound = async (r: any, field: "is_published" | "is_completed") => {
    await supabase.from("rounds").update({ [field]: !r[field] } as any).eq("id", r.id as any);
    load();
  };
  const importPairings = async (round: any, file: File) => {
    try {
      const workbook = XLSX.read(await file.arrayBuffer(), { type: "array" });
      const sheet = workbook.Sheets[workbook.SheetNames[0] ?? ""];
      if (!sheet) throw new Error("The file has no worksheet.");
      const records = XLSX.utils.sheet_to_json<Record<string, unknown>>(sheet, { defval: "", raw: false });
      const normalizeHeader = (value: string) => value.toLowerCase().replace(/[^a-z0-9]/g, "");
      const headers = Object.keys(records[0] ?? {});
      const findHeader = (aliases: string[]) => headers.find((header) => aliases.includes(normalizeHeader(header)));
      const boardHeader = findHeader(["board", "boardno", "boardnumber", "no"]);
      const whiteHeader = findHeader(["white", "whiteplayer", "whitename", "playerwhite", "player1"]);
      const blackHeader = findHeader(["black", "blackplayer", "blackname", "playerblack", "player2"]);
      const resultHeader = findHeader(["result", "score", "points"]);
      const whiteFideHeader = findHeader(["whitefideid", "whitefide", "fideidwhite", "whiteplayerfideid"]);
      const blackFideHeader = findHeader(["blackfideid", "blackfide", "fideidblack", "blackplayerfideid"]);
      if (!whiteHeader || !blackHeader) throw new Error("Include columns named White and Black (or White Player and Black Player).");

      const { data: registrations, error: rosterError } = await supabase
        .from("registrations")
        .select("player_id, player:players(full_name, fide_id)")
        .eq("tournament_id", tid)
        .eq("status", "approved");
      if (rosterError) throw rosterError;
      const nameToIds = new Map<string, string[]>();
      const fideToIds = new Map<string, string[]>();
      const normalizeName = (value: string) => {
        let name = value.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").trim().toLowerCase();
        if (name.includes(",")) {
          const [surname, given] = name.split(",", 2).map((part) => part.trim());
          if (given && surname) name = `${given} ${surname}`;
        }
        return name.replace(/\b(w?gm|w?im|w?fm|w?cm|nm)\b/gi, " ").replace(/[.']/g, "").replace(/\s+/g, " ").trim();
      };
      for (const registration of registrations ?? []) {
        const player = registration.player as unknown as { full_name: string; fide_id: string | null } | null;
        if (!player?.full_name) continue;
        const key = normalizeName(player.full_name);
        nameToIds.set(key, [...(nameToIds.get(key) ?? []), registration.player_id]);
        const fideId = String(player.fide_id ?? "").replace(/\D/g, "");
        if (fideId) fideToIds.set(fideId, [...(fideToIds.get(fideId) ?? []), registration.player_id]);
      }
      const findPlayerId = (value: unknown, fideValue: unknown) => {
        const name = String(value ?? "").trim();
        if (!name || /^(bye|\*+)$/i.test(name)) return null;
        const fideId = String(fideValue ?? "").replace(/\D/g, "");
        if (fideId) {
          const fideMatches = fideToIds.get(fideId) ?? [];
          if (fideMatches.length === 1) return fideMatches[0];
          if (fideMatches.length > 1) throw new Error(`FIDE ID ${fideId} matches multiple approved players.`);
          throw new Error(`FIDE ID ${fideId} in the file does not match an approved player.`);
        }
        const key = normalizeName(name);
        const matches = nameToIds.get(key) ?? [];
        if (matches.length !== 1) throw new Error(matches.length ? `The roster has more than one player named “${name}”.` : `“${name}” is not on this tournament’s approved roster.`);
        return matches[0];
      };
      const imported = records.flatMap((record, index) => {
        const white = findPlayerId(record[whiteHeader], whiteFideHeader ? record[whiteFideHeader] : "");
        const black = findPlayerId(record[blackHeader], blackFideHeader ? record[blackFideHeader] : "");
        if (!white && !black) return [];
        const parsedBoard = boardHeader ? Number.parseInt(String(record[boardHeader]), 10) : index + 1;
        return [{
          round_id: round.id,
          board_number: Number.isFinite(parsedBoard) && parsedBoard > 0 ? parsedBoard : index + 1,
          white_player_id: white,
          black_player_id: black,
          result: resultHeader ? String(record[resultHeader]).trim() || null : null,
        }];
      });
      if (imported.length === 0) throw new Error("No player pairings were found in that file.");
      const { data: existing, error: existingError } = await supabase.from("pairings").select("id").eq("round_id", round.id);
      if (existingError) throw existingError;
      const existingIds = (existing ?? []).map((row) => row.id);
      if (existingIds.length > 0 && !window.confirm(`Replace the ${existingIds.length} existing boards for Round ${round.round_number}?`)) return;
      const { data: inserted, error: insertError } = await supabase.from("pairings").insert(imported).select("id");
      if (insertError) throw insertError;
      if (existingIds.length > 0) {
        const { error: deleteError } = await supabase.from("pairings").delete().in("id", existingIds);
        if (deleteError) {
          toast.error(`Imported ${imported.length} boards, but the previous ${existingIds.length} could not be removed.`);
          return;
        }
      }
      toast.success(`Imported ${imported.length} boards for Round ${round.round_number}`);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not import pairings.");
    }
  };

  const pct = stats.total ? Math.round((stats.checkedIn / stats.total) * 100) : 0;

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <div className="flex items-center gap-2 text-xs uppercase tracking-widest text-destructive"><span className="h-2 w-2 rounded-full bg-destructive animate-pulse" />LIVE</div>
          <h1 className="font-display text-3xl font-semibold mt-1">Tournament Control Center</h1>
        </div>
        <select value={tid} onChange={(e) => setTid(e.target.value)} className="rounded-lg border border-input bg-background px-3 py-2 text-sm">
          {tournaments.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
        </select>
      </div>

      <div className="grid gap-4 sm:grid-cols-3 mb-8">
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="text-xs uppercase text-muted-foreground">Approved</div>
          <div className="mt-1 font-display text-4xl">{stats.total}</div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="text-xs uppercase text-muted-foreground">Checked in</div>
          <div className="mt-1 font-display text-4xl text-success">{stats.checkedIn}</div>
          <div className="mt-2 h-1.5 bg-muted rounded-full overflow-hidden"><div className="h-full bg-success" style={{ width: `${pct}%` }} /></div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5">
          <div className="text-xs uppercase text-muted-foreground">Attendance</div>
          <div className="mt-1 font-display text-4xl">{pct}%</div>
        </div>
      </div>

      <div className="grid lg:grid-cols-2 gap-6">
        <section className="rounded-2xl border border-border bg-card p-5">
          <div className="flex justify-between items-center mb-4">
            <h2 className="font-display text-lg font-semibold">Rounds</h2>
            <button onClick={addRound} className="text-xs px-3 py-1.5 rounded-lg bg-primary text-primary-foreground">+ Round</button>
          </div>
          <p className="mb-4 text-xs text-muted-foreground">Pairings come from your official event file; this screen does not generate random Swiss boards.</p>
          <div className="space-y-2">
            {rounds.map((r) => (
              <div key={r.id} className="flex items-center justify-between p-3 rounded-lg border border-border">
                <div className="font-medium">Round {r.round_number}</div>
                <div className="flex gap-2">
                  <label className="inline-flex items-center gap-1 text-xs px-2 py-1 rounded border border-border cursor-pointer">
                    <Upload size={13} /> Import official file
                    <input type="file" accept=".csv,.xlsx,.xls" className="sr-only" onChange={(event) => {
                      const file = event.currentTarget.files?.[0];
                      if (file) void importPairings(r, file);
                      event.currentTarget.value = "";
                    }} />
                  </label>
                  <button onClick={() => toggleRound(r, "is_published")} className={`text-xs px-2 py-1 rounded ${r.is_published ? "bg-success/10 text-success" : "border border-border"}`}>{r.is_published ? "Published" : "Publish"}</button>
                  <button onClick={() => toggleRound(r, "is_completed")} className={`text-xs px-2 py-1 rounded ${r.is_completed ? "bg-primary/10 text-primary" : "border border-border"}`}>{r.is_completed ? "Complete" : "Mark done"}</button>
                </div>
              </div>
            ))}
            {rounds.length === 0 && <div className="text-sm text-muted-foreground">No rounds yet.</div>}
          </div>
        </section>

        <section className="rounded-2xl border border-border bg-card p-5">
          <h2 className="font-display text-lg font-semibold mb-4">Attendance feed</h2>
          <div className="max-h-96 overflow-y-auto space-y-1 text-sm">
            {stats.players.map((p: any) => (
              <div key={p.id} className="flex items-center justify-between py-1.5 border-b border-border last:border-0">
                <span>{p.player?.full_name}</span>
                <span className={`text-xs ${p.checkin_status === "checked_in" ? "text-success" : "text-muted-foreground"}`}>
                  {p.checkin_status === "checked_in" ? `✓ ${p.checked_in_at ? new Date(p.checked_in_at).toLocaleTimeString() : ""}` : "waiting"}
                </span>
              </div>
            ))}
            {stats.players.length === 0 && <div className="text-muted-foreground">No approved registrations yet.</div>}
          </div>
        </section>
      </div>
    </div>
  );
}
