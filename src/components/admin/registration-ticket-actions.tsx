import { useEffect, useState } from "react";
import { useServerFn } from "@tanstack/react-start";
import { Check, Copy, KeyRound, MessageCircle, QrCode, Ticket, X } from "lucide-react";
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
  const [origin, setOrigin] = useState("");
  const [resetComplete, setResetComplete] = useState(false);
  const [copied, setCopied] = useState(false);
  const resetPasswordFn = useServerFn(resetParticipantPassword);
  const ticketUrl = `${origin}/register/success/${registrationId}`;
  const phoneDigits = (phone ?? "").replace(/\D/g, "").slice(-10);
  const shareUrl = origin && phoneDigits && ticketReady
    ? `https://wa.me/91${phoneDigits}?text=${encodeURIComponent(`Hello ${playerName}, your 64 Squares Society entry is confirmed. View your official ticket here: ${ticketUrl}`)}`
    : null;

  const generatePassword = () => {
    const groups = ["ABCDEFGHJKLMNPQRSTUVWXYZ", "abcdefghijkmnopqrstuvwxyz", "23456789", "!@#$%"];
    const alphabet = groups.join("");
    const random = new Uint32Array(16);
    crypto.getRandomValues(random);
    const chars = groups.map((group, index) => group[random[index] % group.length]);
    chars.push(...Array.from(random.slice(4), (value) => alphabet[value % alphabet.length]));
    for (let i = chars.length - 1; i > 0; i--) {
      const j = random[i % random.length] % (i + 1);
      [chars[i], chars[j]] = [chars[j], chars[i]];
    }
    setPassword(chars.join(""));
    setResetComplete(false);
  };

  const openReset = () => {
    generatePassword();
    setOpen(true);
  };

  const copyPassword = async () => {
    try {
      await navigator.clipboard.writeText(password);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error("Could not copy the password. Select and copy it manually.");
    }
  };

  useEffect(() => {
    setOrigin(window.location.origin);
  }, []);

  const resetPassword = async () => {
    if (password.length < 10) return toast.error("Use at least 10 characters for the temporary password.");
    setSaving(true);
    try {
      const result = await resetPasswordFn({ data: { registrationId, password } });
      if (!result.ok) return toast.error(result.error);
      toast.success(`Password reset for ${playerName}. Share the temporary password securely.`);
      setResetComplete(true);
    } catch {
      toast.error("Could not reset this password. Please try again.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="flex items-center gap-1">
        {ticketReady && (
          <Button type="button" variant="ghost" size="icon" asChild>
          <a href={ticketUrl || `/register/success/${registrationId}`} target="_blank" rel="noreferrer" title="View entry ticket" aria-label={`View ticket for ${playerName}`}>
            <QrCode size={16} />
          </a>
          </Button>
        )}
        {shareUrl && (
          <Button type="button" variant="ghost" size="icon" asChild>
          <a href={shareUrl} target="_blank" rel="noreferrer" title="Share ticket on WhatsApp" aria-label={`Share ticket for ${playerName} on WhatsApp`}>
            <MessageCircle size={16} />
          </a>
          </Button>
        )}
        <Button type="button" variant="ghost" size="icon" onClick={openReset} title="Reset participant password" aria-label={`Reset password for ${playerName}`}>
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
                <p className="mt-1 text-sm text-muted-foreground">For {playerName}. A secure temporary password is generated for you to share privately.</p>
              </div>
              <Button variant="ghost" size="icon" type="button" aria-label="Close" onClick={() => setOpen(false)}><X size={16} /></Button>
            </div>
            {resetComplete ? (
              <div className="mt-5 rounded-lg border border-success/30 bg-success/5 p-4">
                <p className="text-sm font-medium text-success">Password reset. Copy it now; it will not be shown again.</p>
                <div className="mt-3 flex gap-2">
                  <input type="text" readOnly value={password} className="min-w-0 flex-1 rounded-md border border-input bg-background px-3 py-2 font-mono text-sm" />
                  <Button type="button" variant="outline" onClick={() => void copyPassword()}>{copied ? <Check size={15} /> : <Copy size={15} />}{copied ? "Copied" : "Copy"}</Button>
                </div>
              </div>
            ) : (
              <div className="mt-5 rounded-lg border border-border bg-muted/30 p-4">
                <p className="text-xs text-muted-foreground">Generated temporary password</p>
                <p className="mt-1 break-all font-mono text-sm">{password}</p>
                <Button type="button" variant="link" className="mt-2 h-auto p-0 text-xs" onClick={generatePassword}>Generate another</Button>
                <p className="mt-3 text-xs text-muted-foreground">After resetting, send this password to the participant privately. They can change it after signing in.</p>
              </div>
            )}
            <div className="mt-5 flex justify-end gap-2">
              {resetComplete ? (
                <Button type="button" onClick={() => setOpen(false)}>Done</Button>
              ) : (
                <>
                  <Button type="button" variant="outline" onClick={() => setOpen(false)} disabled={saving}>Cancel</Button>
                  <Button type="button" onClick={() => void resetPassword()} disabled={saving || password.length < 10}>{saving ? "Resetting…" : "Reset password"}</Button>
                </>
              )}
            </div>
          </section>
        </div>
      )}
    </>
  );
}