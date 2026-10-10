import { createFileRoute, Link } from "@tanstack/react-router";
import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Plus, Pencil, ExternalLink } from "lucide-react";
import { createArbiterAccount } from "@/lib/arbiter.functions";

export const Route = createFileRoute("/admin/tournaments")({
  component: TournamentsAdmin,
});

const empty = { name: "", slug: "", description: "", venue: "", city: "", start_date: "", end_date: "", registration_deadline: "", entry_fee: 0, prize_pool: 0, total_rounds: 7, time_control: "", status: "draft" as const, is_featured: false, cover_image_url: "", pairing_provider: "", pairing_url: "" };
const arbiterFieldOptions = [
  ["full_name", "Player name"], ["fide_id", "FIDE ID"], ["rating", "Rating"], ["gender", "Gender"],
  ["dob", "Birth year"], ["city", "City"], ["state", "State"], ["school", "Club / School"], ["cda_id", "CDA ID"],
] as const;

function TournamentsAdmin() {
  const [items, setItems] = useState<any[]>([]);
  const [editing, setEditing] = useState<any | null>(null);
  const [form, setForm] = useState<any>(empty);
  const [busy, setBusy] = useState(false);
  const [arbiterBusy, setArbiterBusy] = useState(false);
  const [arbiterName, setArbiterName] = useState("");
  const [arbiterEmail, setArbiterEmail] = useState("");
  const [arbiterPassword, setArbiterPassword] = useState("");
  const [arbiterTournamentId, setArbiterTournamentId] = useState("");
  const [arbiterFields, setArbiterFields] = useState<string[]>(["full_name", "fide_id", "rating", "gender", "dob"]);
  const createArbiter = useServerFn(createArbiterAccount);

  const load = async () => {
    const { data } = await supabase.from("tournaments").select("*").order("start_date", { ascending: false });
    setItems(data ?? []);
  };
  useEffect(() => { load(); }, []);
  useEffect(() => {
    if (!arbiterTournamentId && items.length) setArbiterTournamentId(items[0].id);
  }, [items, arbiterTournamentId]);

  const submitArbiter = async () => {
    if (!arbiterTournamentId) return toast.error("Create or select a tournament first.");
    if (arbiterName.trim().length < 2) return toast.error("Enter the arbiter’s name.");
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(arbiterEmail.trim())) return toast.error("Enter a valid login email.");
    if (arbiterPassword.length < 8) return toast.error("Use a temporary password with at least 8 characters.");
    setArbiterBusy(true);
    try {
      await createArbiter({ data: {
        tournamentId: arbiterTournamentId,
        fullName: arbiterName,
        email: arbiterEmail,
        password: arbiterPassword,
        visibleFields: arbiterFields,
      } });
      toast.success("Arbiter account created and assigned to this tournament.");
      setArbiterName(""); setArbiterEmail(""); setArbiterPassword("");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not create the arbiter account.");
    } finally {
      setArbiterBusy(false);
    }
  };

  const save = async () => {
    setBusy(true);
    try {
      const pairingUrl = String(form.pairing_url ?? "").trim();
      if (pairingUrl) {
        let parsedUrl: URL;
        try {
          parsedUrl = new URL(pairingUrl);
        } catch {
          throw new Error("Enter a valid official pairing link.");
        }
        if (parsedUrl.protocol !== "https:" && parsedUrl.protocol !== "http:") {
          throw new Error("The official pairing link must start with http:// or https://.");
        }
      }
      const payload = { ...form, pairing_url: pairingUrl || null, pairing_provider: String(form.pairing_provider ?? "").trim() || null, entry_fee: Number(form.entry_fee), prize_pool: Number(form.prize_pool), total_rounds: Number(form.total_rounds) };
      if (!payload.slug) payload.slug = payload.name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
      if (editing) {
        const { error } = await supabase.from("tournaments").update(payload).eq("id", editing.id);
        if (error) throw error;
        toast.success("Updated");
      } else {
        const { error } = await supabase.from("tournaments").insert(payload);
        if (error) throw error;
        toast.success("Tournament created");
      }
      setEditing(null); setForm(empty); load();
    } catch (e: any) { toast.error(e.message); } finally { setBusy(false); }
  };

  return (
    <div className="p-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="font-display text-3xl font-semibold">Tournaments</h1>
          <p className="text-sm text-muted-foreground">Create, edit and publish events.</p>
        </div>
        <button onClick={() => { setEditing(null); setForm(empty); }} className="inline-flex items-center gap-2 px-4 py-2 rounded-lg bg-primary text-primary-foreground text-sm"><Plus size={16} />New</button>
      </div>

      <div className="grid lg:grid-cols-[1fr_1.2fr] gap-6">
        <div className="rounded-2xl border border-border bg-card overflow-hidden">
          <table className="w-full text-sm">
            <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
              <tr><th className="text-left px-4 py-2">Name</th><th className="text-left px-4 py-2">Date</th><th className="text-left px-4 py-2">Status</th><th></th></tr>
            </thead>
            <tbody>
              {items.map((t) => (
                <tr key={t.id} className="border-t border-border">
                  <td className="px-4 py-2 font-medium">{t.name}</td>
                  <td className="px-4 py-2 text-muted-foreground">{t.start_date}</td>
                  <td className="px-4 py-2"><span className={`text-xs px-2 py-0.5 rounded-full ${t.status === "ongoing" ? "bg-success/10 text-success" : t.status === "published" ? "bg-primary/10 text-primary" : "bg-muted"}`}>{t.status}</span></td>
                  <td className="px-4 py-2 flex gap-2 justify-end">
                    <Link to="/tournaments/$slug" params={{ slug: t.slug }} className="text-muted-foreground hover:text-foreground"><ExternalLink size={14} /></Link>
                    <button onClick={() => { setEditing(t); setForm({ ...empty, ...t }); }} className="text-muted-foreground hover:text-foreground"><Pencil size={14} /></button>
                  </td>
                </tr>
              ))}
              {items.length === 0 && <tr><td colSpan={4} className="px-4 py-8 text-center text-muted-foreground">No tournaments yet.</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="rounded-2xl border border-border bg-card p-5 space-y-3">
          <h2 className="font-display text-lg font-semibold">{editing ? "Edit tournament" : "New tournament"}</h2>
          {(["name", "slug", "venue", "city", "time_control", "cover_image_url", "pairing_provider", "pairing_url"] as const).map((k) => (
            <div key={k}><label className="text-xs uppercase text-muted-foreground">{k.replace(/_/g, " ")}</label>
              <input type={k === "pairing_url" ? "url" : "text"} placeholder={k === "pairing_provider" ? "Chess-Results, ChessManager…" : k === "pairing_url" ? "https://…" : undefined} value={form[k] ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
            </div>
          ))}
          <div><label className="text-xs uppercase text-muted-foreground">Description</label>
            <textarea rows={3} value={form.description ?? ""} onChange={(e) => setForm({ ...form, description: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["start_date", "end_date", "registration_deadline"] as const).map((k) => (
              <div key={k}><label className="text-xs uppercase text-muted-foreground">{k.replace(/_/g, " ")}</label>
                <input type="date" value={form[k] ?? ""} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-3 gap-2">
            {(["entry_fee", "prize_pool", "total_rounds"] as const).map((k) => (
              <div key={k}><label className="text-xs uppercase text-muted-foreground">{k.replace(/_/g, " ")}</label>
                <input type="number" value={form[k] ?? 0} onChange={(e) => setForm({ ...form, [k]: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm" />
              </div>
            ))}
          </div>
          <div className="flex items-center gap-4">
            <div className="flex-1"><label className="text-xs uppercase text-muted-foreground">Status</label>
              <select value={form.status} onChange={(e) => setForm({ ...form, status: e.target.value })} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm">
                {["draft", "published", "ongoing", "completed", "cancelled"].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            <label className="text-sm flex items-center gap-2 mt-6"><input type="checkbox" checked={form.is_featured} onChange={(e) => setForm({ ...form, is_featured: e.target.checked })} />Featured</label>
          </div>
          <div className="flex gap-2 pt-2">
            {editing && <button onClick={() => { setEditing(null); setForm(empty); }} className="flex-1 py-2 rounded-lg border border-border text-sm">Cancel</button>}
            <button disabled={busy} onClick={save} className="flex-1 py-2 rounded-lg bg-primary text-primary-foreground text-sm disabled:opacity-50">{busy ? "Saving…" : editing ? "Save changes" : "Create tournament"}</button>
          </div>
        </div>
      </div>

      <section className="mt-8 max-w-4xl rounded-2xl border border-border bg-card p-5">
        <h2 className="font-display text-xl font-semibold">Chief Arbiter Access</h2>
        <p className="mt-1 text-sm text-muted-foreground">Create a private sign-in for an arbiter. They will only see approved players for the assigned tournament and fields you select.</p>
        <div className="mt-5 grid gap-3 sm:grid-cols-2">
          <label className="text-xs text-muted-foreground">Tournament
            <select value={arbiterTournamentId} onChange={(event) => setArbiterTournamentId(event.target.value)} className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground">
              <option value="">Select a tournament</option>
              {items.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
            </select>
          </label>
          <label className="text-xs text-muted-foreground">Arbiter name
            <input value={arbiterName} onChange={(event) => setArbiterName(event.target.value)} autoComplete="name" className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground" />
          </label>
          <label className="text-xs text-muted-foreground">Login email
            <input type="email" value={arbiterEmail} onChange={(event) => setArbiterEmail(event.target.value)} autoComplete="off" className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground" />
          </label>
          <label className="text-xs text-muted-foreground">Temporary password (share privately)
            <input type="password" value={arbiterPassword} onChange={(event) => setArbiterPassword(event.target.value)} autoComplete="new-password" className="mt-1 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground" />
          </label>
        </div>
        <div className="mt-5">
          <p className="mb-2 text-xs font-medium uppercase text-muted-foreground">Player details visible to the arbiter</p>
          <div className="grid gap-2 sm:grid-cols-3">
            {arbiterFieldOptions.map(([id, label]) => <label key={id} className="flex items-center gap-2 rounded-lg border border-border px-3 py-2 text-sm">
              <input type="checkbox" checked={arbiterFields.includes(id)} onChange={(event) => setArbiterFields((current) => event.target.checked ? [...current, id] : current.filter((field) => field !== id))} />
              {label}
            </label>)}
          </div>
          <p className="mt-2 text-xs text-muted-foreground">Mobile, email, payment information, proofs, and internal notes are never shown in this portal.</p>
        </div>
        <button disabled={arbiterBusy || !items.length} onClick={submitArbiter} className="mt-5 rounded-lg bg-primary px-4 py-2 text-sm text-primary-foreground disabled:opacity-50">
          {arbiterBusy ? "Creating account…" : "Create arbiter access"}
        </button>
      </section>
    </div>
  );
}
