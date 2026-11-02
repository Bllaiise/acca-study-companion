import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, type FormEvent } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppIcon } from "@/components/AppIcon";

export const Route = createFileRoute("/reset-password")({
  head: () => ({ meta: [{ title: "New password | ACCA Companion" }, { name: "robots", content: "noindex" }] }),
  component: Reset,
});

/** Opened from the reset email: the link signs in for this one step, then the new password is saved. */
function Reset() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    if (password.length < 8) { setMsg("Use at least 8 characters."); return; }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password });
    setBusy(false);
    if (error) { setMsg("Could not save. Open the link from the email again."); return; }
    navigate({ to: "/", replace: true });
  }
  return (
    <main className="mx-auto flex min-h-dvh w-full max-w-sm flex-col justify-center px-5 py-10" style={{ paddingTop: "max(2.5rem, env(safe-area-inset-top))" }}>
      <p className="mb-8 flex items-center gap-2.5 font-semibold"><AppIcon className="size-9" />ACCA Companion</p>
      <h1 className="text-2xl font-semibold">New password</h1>
      <form onSubmit={submit} className="mt-6 space-y-4">
        <label className="block space-y-2 text-sm font-medium">
          <span>Password</span>
          <input type="password" autoComplete="new-password" required value={password} onChange={(e) => setPassword(e.target.value)} className="h-12 w-full rounded-lg border bg-background px-3 text-base" />
        </label>
        {msg && <p role="status" className="text-sm text-muted-foreground">{msg}</p>}
        <button type="submit" disabled={busy} className="h-12 w-full rounded-lg bg-primary text-base font-medium text-primary-foreground">{busy ? "Saving..." : "Save password"}</button>
      </form>
    </main>
  );
}
