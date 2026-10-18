import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export function AppHeader() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  async function signOut() {
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <header className="mx-auto flex max-w-2xl items-center justify-between px-5 pt-6 pb-2">
      <Link to="/" className="font-display text-xl text-foreground">
        ACCA tracker
      </Link>
      <button onClick={signOut} className="text-sm text-muted-foreground hover:text-foreground">
        Sign out
      </button>
    </header>
  );
}
