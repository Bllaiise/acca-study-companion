import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { AppIcon } from "@/components/AppIcon";
import { ForgotPassword } from "@/components/ForgotPassword";

export const Route = createFileRoute("/auth")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Sign in | ACCA Companion" },
      { name: "description", content: "Sign in to your ACCA study companion." },
      { property: "og:title", content: "Sign in | ACCA Companion" },
      { property: "og:description", content: "Sign in to your ACCA study companion." },
    ],
  }),
  component: AuthPage,
});

function AuthPage() {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [msg, setMsg] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setMsg(null);
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    setBusy(false);
    if (error) return setMsg(error.message);
    // Back to the Claude consent page when sign-in started there; only that same-site path is accepted.
    const next = new URLSearchParams(window.location.search).get("next") ?? "";
    if (next.startsWith("/oauth/authorize?")) return window.location.assign(next);
    navigate({ to: "/" });
  }

  return (
    <div className="flex min-h-screen flex-col justify-center px-4 py-10">
      <div className="mx-auto w-full max-w-sm">
        <div className="flex items-center gap-2.5">
          <AppIcon className="size-9" />
          <span className="font-semibold">ACCA Companion</span>
        </div>
        <h1 className="mt-8 text-2xl">Sign in</h1>
        <form onSubmit={submit} className="mt-6 space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="email">Email</Label>
            <Input
              id="email"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
            />
          </div>
          {msg && <p className="text-sm text-muted-foreground">{msg}</p>}
          <Button type="submit" className="h-10 w-full" disabled={busy}>
            Sign in
          </Button>
        </form>
        <ForgotPassword email={email} onMsg={setMsg} />
      </div>
    </div>
  );
}
