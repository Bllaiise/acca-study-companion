import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";

/** Sends a password reset link to the email typed above. */
export function ForgotPassword({ email, onMsg }: { email: string; onMsg: (m: string) => void }) {
  const [busy, setBusy] = useState(false);
  async function send() {
    const clean = email.trim();
    if (!clean) { onMsg("Enter your email above, then tap Forgot password."); return; }
    setBusy(true);
    const { error } = await supabase.auth.resetPasswordForEmail(clean, { redirectTo: window.location.origin + "/reset-password" });
    setBusy(false);
    onMsg(error ? "Could not send the reset link. Try again." : "If that email has an account, a reset link is on its way.");
  }
  return (
    <button type="button" onClick={() => void send()} disabled={busy} className="min-h-11 text-left text-sm text-muted-foreground underline-offset-4 hover:underline">
      {busy ? "Sending..." : "Forgot password?"}
    </button>
  );
}
