import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { ArrowLeft } from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppIcon } from "@/components/AppIcon";

export function AppHeader() {
  const navigate = useNavigate();
  const path = useRouterState({ select: (r) => r.location.pathname });
  const qc = useQueryClient();
  const [dark, setDark] = useState(false);
  useEffect(() => setDark(document.documentElement.classList.contains("dark")), []);
  function toggleTheme() {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle("dark", next);
    try {
      localStorage.setItem("theme", next ? "dark" : "light");
    } catch {
      // storage unavailable: theme still applies for this visit
    }
  }
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <header className="border-b" style={{ paddingTop: "env(safe-area-inset-top)" }}>
      <div className="mx-auto flex max-w-2xl items-center justify-between px-5 py-3">
        {path !== "/" && (
          <button type="button" onClick={() => (history.length > 1 ? history.back() : navigate({ to: "/" }))} className="-ml-3 mr-1 flex h-11 w-11 items-center justify-center rounded-full text-muted-foreground" aria-label="Back">
            <ArrowLeft className="h-5 w-5" />
          </button>
        )}
        <Link to="/" className="mr-auto flex items-center gap-2.5 font-semibold text-foreground">
          <AppIcon />
          ACCA Companion
        </Link>
        <div className="flex items-center gap-4 text-sm">
          <Link
            to="/settings"
            className="text-muted-foreground hover:text-foreground"
            activeProps={{ className: "text-primary" }}
          >
            Settings
          </Link>
          <button onClick={toggleTheme} className="text-muted-foreground hover:text-foreground">
            {dark ? "Light" : "Dark"}
          </button>
          <button onClick={signOut} className="text-muted-foreground hover:text-foreground">
            Sign out
          </button>
        </div>
      </div>
    </header>
  );
}
