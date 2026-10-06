import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const resetSchema = z.object({
  registrationId: z.string().uuid(),
  password: z.string().min(10, "Use at least 10 characters").max(72),
});

export const resetParticipantPassword = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator((input: unknown) => resetSchema.parse(input))
  .handler(async ({ data, context }) => {
    const { data: isAdmin, error: roleError } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });
    if (roleError || !isAdmin) return { ok: false as const, error: "Only an administrator can reset this password." };

    try {
      const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
      const { data: registration, error: registrationError } = await supabaseAdmin
        .from("registrations")
        .select("player_id, player:players(user_id)")
        .eq("id", data.registrationId)
        .maybeSingle();
      if (registrationError) return { ok: false as const, error: "Could not find this registration." };
      if (!registration) return { ok: false as const, error: "This registration no longer exists." };

      const player = Array.isArray(registration.player) ? registration.player[0] : registration.player;
      let userId = player?.user_id ?? null;
      if (!userId) {
        const { data: contact } = await supabaseAdmin
          .from("player_private")
          .select("phone")
          .eq("player_id", registration.player_id)
          .maybeSingle();
        const phone = String(contact?.phone ?? "").replace(/\D/g, "").slice(-10);
        if (!phone) return { ok: false as const, error: "This player has no linked login account." };
        const { data: profile } = await supabaseAdmin
          .from("profiles")
          .select("id")
          .eq("phone", phone)
          .maybeSingle();
        userId = profile?.id ?? null;
      }
      if (!userId) return { ok: false as const, error: "This player has no linked login account." };

      const { error: updateError } = await supabaseAdmin.auth.admin.updateUserById(userId, { password: data.password });
      if (updateError) {
        if (updateError.code === "weak_password" || /weak|common|easy to guess/i.test(updateError.message)) {
          return { ok: false as const, error: "That password is too common. Choose a less predictable temporary password." };
        }
        return { ok: false as const, error: updateError.message || "Could not reset this password." };
      }
      return { ok: true as const };
    } catch {
      return { ok: false as const, error: "Could not reset this password. Please try again." };
    }
  });