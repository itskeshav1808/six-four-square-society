import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const accountSchema = z.object({
  tournamentId: z.string().uuid(),
  fullName: z.string().trim().min(2).max(120),
  email: z.string().trim().email().max(254),
  password: z.string().min(8).max(72),
  visibleFields: z.array(z.enum(["full_name", "fide_id", "rating", "gender", "dob", "city", "state", "school", "cda_id"])).max(9),
});

const rosterSchema = z.object({ tournamentId: z.string().uuid() });

function accountErrorMessage(error: unknown) {
  if (typeof error === "object" && error !== null) {
    const details = error as { code?: unknown; message?: unknown; status?: unknown };
    if (details.code === "weak_password" || (details.status === 422 && typeof details.message === "string" && /weak|common|easy to guess/i.test(details.message))) {
      return "That password is too common or easy to guess. Choose a stronger temporary password.";
    }
    if (typeof details.message === "string" && details.message.trim()) return details.message;
  }
  if (error instanceof Error && error.message.trim()) return error.message;
  return "Could not create the arbiter account. Please try again.";
}

async function assertRole(supabase: any, userId: string, role: "admin" | "arbiter") {
  const { data, error } = await supabase.rpc("has_role", { _user_id: userId, _role: role });
  if (error) throw new Error(error.message);
  if (!data) throw new Error("You do not have access to this area.");
}

export const createArbiterAccount = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => accountSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertRole(context.supabase, context.userId, "admin");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

    const { data: tournament, error: tournamentError } = await supabaseAdmin
      .from("tournaments")
      .select("id")
      .eq("id", data.tournamentId)
      .maybeSingle();
    if (tournamentError) throw new Error(tournamentError.message);
    if (!tournament) throw new Error("Tournament not found.");

    const { data: created, error: createError } = await supabaseAdmin.auth.admin.createUser({
      email: data.email.toLowerCase(),
      password: data.password,
      email_confirm: true,
      user_metadata: { full_name: data.fullName },
    });
    if (createError || !created.user) throw new Error(accountErrorMessage(createError));

    const userId = created.user.id;
    const { error: roleError } = await supabaseAdmin.from("user_roles").insert({ user_id: userId, role: "arbiter" });
    if (roleError) {
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error(roleError.message);
    }

    const { error: assignmentError } = await supabaseAdmin.from("tournament_arbiters").insert({
      user_id: userId,
      tournament_id: data.tournamentId,
      display_name: data.fullName,
      login_email: data.email.toLowerCase(),
      visible_fields: data.visibleFields,
      created_by: context.userId,
    });
    if (assignmentError) {
      await supabaseAdmin.from("user_roles").delete().eq("user_id", userId).eq("role", "arbiter");
      await supabaseAdmin.auth.admin.deleteUser(userId);
      throw new Error(assignmentError.message);
    }

    return { ok: true as const };
  });

export const getArbiterRoster = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .validator((input: unknown) => rosterSchema.parse(input))
  .handler(async ({ data, context }) => {
    await assertRole(context.supabase, context.userId, "arbiter");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data: assignment, error: assignmentError } = await supabaseAdmin
      .from("tournament_arbiters")
      .select("tournament_id, display_name, login_email, visible_fields, tournament:tournaments(name, start_date, pairing_provider, pairing_url)")
      .eq("user_id", context.userId)
      .eq("tournament_id", data.tournamentId)
      .maybeSingle();
    if (assignmentError) throw new Error(assignmentError.message);
    if (!assignment) throw new Error("You are not assigned to this tournament.");

    const allowedFields = new Set(["full_name", "fide_id", "rating", "gender", "dob", "city", "state", "school", "cda_id"]);
    const visibleFields = (assignment.visible_fields ?? []).filter((field) => allowedFields.has(field));
    const select = visibleFields.includes("dob")
      ? "id, category:tournament_categories(name), player:players(full_name, fide_id, rating, gender, city, state, school, cda_id, contact:player_private(dob))"
      : "id, category:tournament_categories(name), player:players(full_name, fide_id, rating, gender, city, state, school, cda_id)";
    const { data: registrations, error: rosterError } = await supabaseAdmin
      .from("registrations")
      .select(select)
      .eq("tournament_id", data.tournamentId)
      .eq("status", "approved")
      .eq("is_draft", false)
      .order("created_at", { ascending: true });
    if (rosterError) throw new Error(rosterError.message);

    const rows = (registrations ?? []).map((registration: any) => {
      const player = registration.player ?? {};
      const dob = player.contact?.dob ? new Date(`${player.contact.dob}T00:00:00`).getFullYear() : "";
      const values: Record<string, string | number> = {
        full_name: player.full_name ?? "",
        fide_id: player.fide_id ?? "",
        rating: player.rating ?? "",
        gender: player.gender ?? "",
        dob,
        city: player.city ?? "",
        state: player.state ?? "",
        school: player.school ?? "",
        cda_id: player.cda_id ?? "",
      };
      return {
        category: registration.category?.name ?? "",
        ...Object.fromEntries(visibleFields.map((field) => [field, values[field] ?? ""])),
      };
    });

    return {
      displayName: assignment.display_name,
      loginEmail: assignment.login_email,
      visibleFields,
      tournament: assignment.tournament,
      rows,
    };
  });

export const getMyArbiterTournaments = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    await assertRole(context.supabase, context.userId, "arbiter");
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const { data, error } = await supabaseAdmin
      .from("tournament_arbiters")
      .select("tournament_id, tournament:tournaments(name, start_date, pairing_provider, pairing_url)")
      .eq("user_id", context.userId)
      .order("created_at", { ascending: false });
    if (error) throw new Error(error.message);
    return (data ?? []).map((assignment: any) => ({
      id: assignment.tournament_id as string,
      ...(assignment.tournament ?? {}),
    }));
  });