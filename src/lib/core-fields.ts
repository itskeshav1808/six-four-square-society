import type { FieldVisibility } from "@/routes/admin/form-builder";

/**
 * Standard registration questions (the built-in ones, not admin-added custom
 * questions). Admins can control where each appears in the Entries Sheet via
 * the Form Builder; defaults below apply until they change them.
 */
export type CoreField = {
  id: string;
  label: string;
  defaultVisibility: FieldVisibility;
  /** Pulls the answer out of a registration row joined with player + contact. */
  get: (r: any) => string;
};

const show = (v: any) => (v === undefined || v === null || v === "" ? "—" : String(v));

export const CORE_FIELDS: CoreField[] = [
  { id: "full_name", label: "Full name", defaultVisibility: "table", get: (r) => show(r.player?.full_name) },
  { id: "city", label: "City", defaultVisibility: "table", get: (r) => show(r.player?.city) },
  { id: "email", label: "Email", defaultVisibility: "table", get: (r) => show(r.player?.contact?.email) },
  { id: "phone", label: "Mobile", defaultVisibility: "table", get: (r) => show(r.player?.contact?.phone) },
  { id: "rating", label: "Rating", defaultVisibility: "table", get: (r) => show(r.player?.rating) },
  { id: "dob", label: "Date of birth", defaultVisibility: "detail", get: (r) => show(r.player?.contact?.dob) },
  { id: "gender", label: "Gender", defaultVisibility: "detail", get: (r) => show(r.player?.gender) },
  { id: "state", label: "State", defaultVisibility: "detail", get: (r) => show(r.player?.state) },
  { id: "school", label: "School / Academy", defaultVisibility: "detail", get: (r) => show(r.player?.school) },
  { id: "parent_name", label: "Parent name", defaultVisibility: "detail", get: (r) => show(r.player?.contact?.parent_name) },
  { id: "parent_phone", label: "Parent phone", defaultVisibility: "private", get: (r) => show(r.player?.contact?.parent_phone) },
  { id: "fide_id", label: "FIDE ID", defaultVisibility: "table", get: (r) => show(r.player?.fide_id) },
  { id: "cda_id", label: "CDA ID", defaultVisibility: "detail", get: (r) => show(r.player?.cda_id) },
  { id: "emergency_contact", label: "Emergency contact", defaultVisibility: "private", get: (r) => show(r.player?.contact?.emergency_contact) },
  { id: "photo", label: "Player photo", defaultVisibility: "detail", get: (r) => show(r.player?.avatar_url) },
];

export function coreVisibility(config: any, id: string): FieldVisibility {
  const v = config?.coreVisibility?.[id];
  if (v === "table" || v === "detail" || v === "private") return v;
  return CORE_FIELDS.find((f) => f.id === id)?.defaultVisibility ?? "detail";
}
