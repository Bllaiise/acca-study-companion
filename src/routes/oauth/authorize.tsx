import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import type { Session } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { AppIcon } from "@/components/AppIcon";
import {
  approveAuthorization,
  describeAuthorization,
  type AuthorizeParams,
} from "@/lib/oauth.functions";

export const Route = createFileRoute("/oauth/authorize")({
  ssr: false,
  component: AuthorizePage,
  head: () => ({ meta: [{ title: "Connect to Claude" }, { name: "robots", content: "noindex" }] }),
  headers: () => ({
    "Content-Security-Policy": "frame-ancestors 'none'",
    "X-Frame-Options": "DENY",
  }),
});

function readParams(): AuthorizeParams | null {
  const q = new URLSearchParams(window.location.search);
  if (q.get("response_type") !== "code" || q.get("code_challenge_method") !== "S256") return null;
  const p = {
    client_id: q.get("client_id") ?? "",
    redirect_uri: q.get("redirect_uri") ?? "",
    code_challenge: q.get("code_challenge") ?? "",
    code_challenge_method: "S256" as const,
    state: q.get("state") ?? undefined,
    scope: q.get("scope") ?? undefined,
  };
  return p.client_id && p.redirect_uri && p.code_challenge ? p : null;
}

function Shell({ children }: { children: React.ReactNode }) {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-5 px-4">
      {children}
    </main>
  );
}

function AuthorizePage() {
  const [session, setSession] = useState<Session | null | undefined>(undefined);
  const [params, setParams] = useState<AuthorizeParams | null | undefined>(undefined);
  const [info, setInfo] = useState<{ clientName: string; redirectHost: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    void supabase.auth.getSession().then(({ data }) => setSession(data.session));
    if (window.top !== window.self) {
      setError("Open this page directly, not inside another site.");
      return;
    }
    const p = readParams();
    setParams(p);
    if (!p) {
      setError("This sign-in link is incomplete. Start again from Claude.");
      return;
    }
    void describeAuthorization({ data: p })
      .then((r) => (r.ok ? setInfo(r) : setError(r.error)))
      .catch(() => setError("Could not check this request. Try again."));
  }, []);

  if (session === undefined || params === undefined)
    return (
      <Shell>
        <p className="text-muted-foreground">Loading</p>
      </Shell>
    );
  if (error)
    return (
      <Shell>
        <h1 className="text-xl font-semibold">Can't connect</h1>
        <p className="text-sm text-muted-foreground">{error}</p>
      </Shell>
    );
  if (!session) {
    const back = `${window.location.pathname}${window.location.search}`;
    return (
      <Shell>
        <div className="flex items-center gap-2.5">
          <AppIcon className="size-9" />
          <span className="font-semibold">ACCA Companion</span>
        </div>
        <h1 className="text-2xl">Sign in to connect Claude</h1>
        <Button
          className="h-10"
          onClick={() => window.location.assign(`/auth?next=${encodeURIComponent(back)}`)}
        >
          Sign in
        </Button>
      </Shell>
    );
  }
  if (!info)
    return (
      <Shell>
        <p className="text-muted-foreground">Loading</p>
      </Shell>
    );

  async function allow() {
    setBusy(true);
    try {
      const r = await approveAuthorization({ data: params! });
      if ("redirect" in r) {
        window.location.assign(r.redirect);
        return;
      }
      setError(r.error);
    } catch {
      setError("Could not connect. Try again.");
    }
    setBusy(false);
  }
  function deny() {
    const u = new URL(params!.redirect_uri);
    u.searchParams.set("error", "access_denied");
    if (params!.state) u.searchParams.set("state", params!.state);
    window.location.assign(u.toString());
  }

  const loopback = /^(localhost|127\.0\.0\.1|\[::1\])(:\d+)?$/.test(info.redirectHost);
  return (
    <Shell>
      <div className="flex items-center gap-2.5">
        <AppIcon className="size-9" />
        <span className="font-semibold">ACCA Companion</span>
      </div>
      <div>
        <h1 className="text-2xl">Connect {loopback ? "Claude Code" : "Claude"}?</h1>
        <p className="mt-2 text-sm text-muted-foreground">Signed in as {session.user.email}</p>
      </div>
      <ul className="space-y-1.5 text-sm">
        <li>Read exams, study hours, linked ATX and AA progress, next exam</li>
        <li>Log study sessions</li>
      </ul>
      <p className="text-xs text-muted-foreground">
        Returns to <strong>{info.redirectHost}</strong>.
        {loopback &&
          " An app on your own computer: allow only if you started this from Claude Code."}{" "}
        Revoke any time in Settings.
      </p>
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" className="h-10" onClick={deny} disabled={busy}>
          Cancel
        </Button>
        <Button className="h-10" onClick={() => void allow()} disabled={busy}>
          {busy ? "Connecting" : "Allow"}
        </Button>
      </div>
    </Shell>
  );
}
