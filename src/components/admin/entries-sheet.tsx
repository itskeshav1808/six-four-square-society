import { useEffect, useMemo, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { toast } from "sonner";
import { Download, ChevronDown, ChevronRight, Sheet, SlidersHorizontal } from "lucide-react";
import * as XLSX from "xlsx";
import type { CustomField } from "@/routes/admin/form-builder";
import { CORE_FIELDS, coreVisibility } from "@/lib/core-fields";

type SheetColumn = {
  id: string;
  label: string;
  visibility: "table" | "detail" | "private";
  get: (row: any) => string;
};

/**
 * Admin spreadsheet with every standard and custom answer in the same row.
 * Private fields remain visible to admins here but are excluded from exports.
 */
export function EntriesSheet({ tournamentFilter }: { tournamentFilter: string }) {
  const [fields, setFields] = useState<CustomField[]>([]);
  const [coreVisibilities, setCoreVisibilities] = useState<Record<string, string>>({});
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [open, setOpen] = useState(false);
  const [hiddenColumns, setHiddenColumns] = useState<string[]>([]);
  const [columnsOpen, setColumnsOpen] = useState(false);

  useEffect(() => {
    supabase.from("site_content").select("body").eq("key", "registration_form_config").maybeSingle().then(({ data }) => {
      try {
        const parsed = JSON.parse(data?.body ?? "{}");
        setFields(Array.isArray(parsed.fields) ? parsed.fields : []);
        setCoreVisibilities(parsed.coreVisibility && typeof parsed.coreVisibility === "object" ? parsed.coreVisibility : {});
      } catch { setFields([]); }
    });
  }, []);

  useEffect(() => {
    if (!open) return;
    setLoading(true);
    let q = supabase
      .from("registrations")
      .select("id, amount, status, payment_status, checkin_status, created_at, custom_fields, player:players(full_name, city, rating, gender, state, school, fide_id, cda_id, avatar_url, contact:player_private(email, phone, dob, parent_name, parent_phone, emergency_contact)), tournament:tournaments(name), category:tournament_categories(name)")
      .eq("is_draft", false)
      .order("created_at", { ascending: false });
    if (tournamentFilter) q = q.eq("tournament_id", tournamentFilter);
    q.then(({ data, error }) => {
      if (error) toast.error(error.message);
      setRows(data ?? []);
      setLoading(false);
    });
  }, [open, tournamentFilter]);

  const allColumns = useMemo<SheetColumn[]>(() => [
    ...CORE_FIELDS.map((field) => ({
      id: `core:${field.id}`,
      label: field.label,
      visibility: coreVisibility({ coreVisibility: coreVisibilities }, field.id),
      get: field.get,
    })),
    { id: "meta:tournament", label: "Tournament", visibility: "table", get: (row) => row.tournament?.name ?? "—" },
    { id: "meta:category", label: "Category", visibility: "table", get: (row) => row.category?.name ?? "—" },
    { id: "meta:amount", label: "Amount", visibility: "table", get: (row) => row.amount == null ? "—" : String(row.amount) },
    { id: "meta:status", label: "Status", visibility: "table", get: (row) => row.status ?? "—" },
    { id: "meta:payment", label: "Payment", visibility: "table", get: (row) => row.payment_status ?? "—" },
    { id: "meta:checkin", label: "Check-in", visibility: "table", get: (row) => row.checkin_status ?? "—" },
    { id: "meta:registered", label: "Registered", visibility: "table", get: (row) => row.created_at ? new Date(row.created_at).toLocaleString() : "—" },
    ...fields.map((field) => ({
      id: `custom:${field.id}`,
      label: field.label,
      visibility: field.visibility ?? "table",
      get: (row: any) => {
        const value = row.custom_fields?.[field.id];
        if (value === undefined || value === null || value === "") return "—";
        return field.type === "checkbox" ? (value ? "Yes" : "No") : String(value);
      },
    })),
  ], [coreVisibilities, fields]);

  const columns = useMemo(() => allColumns.filter((column) => !hiddenColumns.includes(column.id)), [allColumns, hiddenColumns]);

  const exportSheet = () => {
    const exportColumns = columns.filter((column) => column.visibility !== "private");
    const data = rows.map((row) => Object.fromEntries(exportColumns.map((column) => [column.label, column.get(row)])));
    const ws = XLSX.utils.json_to_sheet(data);
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Entries");
    XLSX.writeFile(wb, `entries_${Date.now()}.xlsx`);
    toast.success(`Exported ${data.length} entries`);
  };

  if (fields.length === 0) return null;

  return (
    <div className="mb-6 rounded-2xl border border-border bg-card">
      <button onClick={() => setOpen((o) => !o)} className="w-full flex items-center gap-2 px-4 py-3 text-left">
        {open ? <ChevronDown size={16} /> : <ChevronRight size={16} />}
        <Sheet size={16} className="text-gold" />
        <span className="font-medium text-sm">Entries Sheet</span>
        <span className="text-xs text-muted-foreground">· complete player rows</span>
      </button>

      {open && (
        <div className="border-t border-border p-4">
          <div className="flex items-center justify-end gap-2 mb-3">
            <div className="relative">
              <button onClick={() => setColumnsOpen((value) => !value)} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border text-xs" aria-expanded={columnsOpen}>
                <SlidersHorizontal size={14} />Columns
              </button>
              {columnsOpen && (
                <div className="absolute right-0 top-full z-20 mt-1 max-h-80 w-64 overflow-y-auto border border-border bg-card p-2 shadow-lg">
                  {allColumns.map((column) => (
                    <label key={column.id} className="flex items-center gap-2 px-2 py-1.5 text-xs">
                      <input
                        type="checkbox"
                        checked={!hiddenColumns.includes(column.id)}
                        onChange={(event) => setHiddenColumns((current) => event.target.checked ? current.filter((id) => id !== column.id) : [...current, column.id])}
                      />
                      <span className="min-w-0 flex-1 truncate">{column.label}</span>
                      {column.visibility === "private" && <span className="text-warning">Private</span>}
                    </label>
                  ))}
                </div>
              )}
            </div>
            <button onClick={exportSheet} className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border text-xs">
              <Download size={14} />Export Excel
            </button>
          </div>
          {loading ? (
            <div className="text-sm text-muted-foreground py-6 text-center">Loading entries…</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-max text-sm">
                <thead className="bg-muted/50 text-xs uppercase text-muted-foreground">
                  <tr>
                    {columns.map((column) => (
                      <th key={column.id} className="text-left px-3 py-2 whitespace-nowrap">{column.label}{column.visibility === "private" && <span className="ml-1 normal-case text-warning">private</span>}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {rows.map((r) => (
                    <tr key={r.id} className="border-t border-border hover:bg-muted/20">
                      {columns.map((column) => <td key={column.id} className="max-w-64 px-3 py-2 text-xs whitespace-nowrap">{column.id === "core:photo" && r.player?.avatar_url ? <a href={r.player.avatar_url} target="_blank" rel="noreferrer" className="text-primary underline">View photo</a> : column.get(r)}</td>)}
                    </tr>
                  ))}
                  {rows.length === 0 && <tr><td colSpan={Math.max(columns.length, 1)} className="px-4 py-10 text-center text-muted-foreground">No entries yet.</td></tr>}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
