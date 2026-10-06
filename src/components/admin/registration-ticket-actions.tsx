import { useState } from "react";
import { KeyRound, MessageCircle, QrCode, Ticket, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { resetParticipantPassword } from "@/lib/participant-admin.functions";

export function RegistrationTicketActions({
  registrationId,
  playerName,
  phone,
  ticketReady,
}: {
  registrationId: string;
  playerName: string;
  phone?: string | null;
  ticketReady: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [password, setPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const ticketUrl = `${window.location.origin}/register/success/${registrationId}`;
  const phoneDigits = (phone ?? "").replace(/\D/g, "").slice(-10);
  const shareUrl = phoneDigits && ticketReady
    ? `https://wa.me/91${phoneDigits}?text=${encodeURIComponent(`Hello ${playerName}, your 64 Squares Society entry is confirmed. View your official ticket here: ${ticketUrl}`)}`
    : null;

  const resetPassword = async () => {
    if (password.length < 10) return toast.error("Use at least 10 characters for the temporary password.");
    setSaving(true);
    try {
      const result = await resetParticipantPassword({ data: { registrationId, password } });
      if (!result.ok) return toast.error(result.error);
      toast.success(`Password reset for ${playerName}. Share the temporary password securely.`);
      setPassword("");
      setOpen(false);
    } catch {
      toast.error("Could not reset this password. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-1">
        <Button type="button" variant="ghost" size="icon" asChild disabled={!ticketReady}>
          <a href={ticketReady ? ticketUrl : undefined} target="_blank" rel="noreferrer" title={ticketReady ? "View entry ticket" : "Ticket appears after approval and payment verification"} aria-label={`View ticket for ${playerName}`}>
            <QrCode size={16} />
          </a>
        </Button>
        <Button type="button" variant="ghost" size="icon" asChild disabled={!shareUrl}>
          <a href={shareUrl ?? undefined} target="_blank" rel="noreferrer" title={shareUrl ? "Share ticket on WhatsApp" : "WhatsApp ticket sharing needs a verified entry and mobile number"} aria-label={`Share ticket for ${playerName} on WhatsApp`}>
            <MessageCircle size={16} />
          </a>
        </Button>
        <Button type="button" variant="ghost" size="icon" onClick={() => setOpen(true)} title="Reset participant password" aria-label={`Reset password for ${playerName}`}>
          <KeyRound size={16} />
        </Button>
      </div>

      {open && (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-background/80 px-4 backdrop-blur-sm" onClick={() => !saving && setOpen(false)}>
          <section role="dialog" aria-modal="true" aria-labelledby={`password-reset-${registrationId}`} className="w-full max-w-md border border-border bg-card p-6 shadow-xl" onClick={(event) => event.stopPropagation()}>
            <div className="flex items-start justify-between gap-4">
              <div>
                <div className="flex items-center gap-2 text-gold"><Ticket size={17} /><span className="text-xs uppercase tracking-[0.16em]">Participant account</span></div>
                <h2 id={`password-reset-${registrationId}`} className="mt-2 font-display text-2xl">Reset password</h2>
                <p className="mt-1 text-sm text-muted-foreground">For {playerName}. Choose a temporary password and share it privately.</p>
              </div>
              <Button variant="ghost" size="icon" type="button" aria-label="Close" onClick={() => setOpen(false)}><X size={16} /></Button>
            </div>
            <label className="mt-5 block text-sm">Temporary password
              <input type="password" autoComplete="new-password" minLength={10} maxLength={72} value={password} onChange={(event) => setPassword(event.target.value)} className="mt-1 w-full rounded-md border border-input bg-background px-3 py-2.5" />
            </label>
            <div className="mt-5 flex justify-end gap-2">
              <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
              <Button type="button" onClick={() => void resetPassword()} disabled={saving || password.length < 10}>{saving ? "Resetting…" : "Reset password"}</Button>
            </div>
          </section>
        </div>
      )}
    </>
  );
}