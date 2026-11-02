import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

type Row = { id: number; message: string; route: string; occurrences: number; last_seen: string };

const when = (iso: string) =>
  new Date(iso).toLocaleString("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" });

/** Last 20 errors from error_log (owner/admins only; hidden for everyone else). */
export function RecentErrors({ className = "space-y-3 rounded-xl border bg-card p-5", titleClassName = "text-lg font-semibold" }: { className?: string; titleClassName?: string }) {
  const [allowed, setAllowed] = useState(false);
  const [rows, setRows] = useState<Row[] | null>(null);
  const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    const { data, error } = await supabase.from("error_log").select("id,message,route,occurrences,last_seen").order("last_seen", { ascending: false }).limit(20);
    if (!error) setRows(data ?? []);
  }, []);
  useEffect(() => {
    let live = true;
    void supabase.rpc("error_log_reader").then(({ data }) => {
      if (live && data === true) {
        setAllowed(true);
        void load();
      }
    });
    return () => {
      live = false;
    };
  }, [load]);
  if (!allowed) return null;
  async function clear() {
    setBusy(true);
    const { error } = await supabase.from("error_log").delete().gte("id", 0);
    setBusy(false);
    if (error) toast.error("Not cleared");
    await load();
  }
  return (
    <section className={className} aria-labelledby="recent-errors">
      <div className="flex items-center justify-between gap-3">
        <h2 id="recent-errors" className={titleClassName}>Recent errors</h2>
        {rows && rows.length > 0 && (
          <Button size="sm" variant="outline" disabled={busy} onClick={() => void clear()}>
            Clear
          </Button>
        )}
      </div>
      {rows && rows.length === 0 && <p className="text-sm text-muted-foreground">None</p>}
      {rows && rows.length > 0 && (
        <ul className="divide-y border-t">
          {rows.map((r) => (
            <li key={r.id} className="py-2 text-sm">
              <p className="break-words">{r.message}</p>
              <p className="text-xs text-muted-foreground">
                {r.route || "/"} · {r.occurrences}× · {when(r.last_seen)}
              </p>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
