import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { backupNow } from "@/lib/backup.functions";

const monthLabel = (name: string) => {
  const m = /(\d{4})-(\d{2})/.exec(name);
  return m
    ? new Date(Number(m[1]), Number(m[2]) - 1, 1).toLocaleDateString("en-GB", {
        month: "long",
        year: "numeric",
      })
    : name;
};

/** Monthly Excel backups in private storage (kept 24 months). */
export function Backups() {
  const [busy, setBusy] = useState(false);
  const files = useQuery({
    queryKey: ["backups"],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("backups")
        .list("", { limit: 100, sortBy: { column: "name", order: "desc" } });
      if (error) throw error;
      return (data ?? []).filter((f) => f.name.endsWith(".xlsx"));
    },
  });
  async function download(name: string) {
    const { data, error } = await supabase.storage
      .from("backups")
      .createSignedUrl(name, 60, { download: name });
    if (error || !data) {
      toast.error("Could not download.");
      return;
    }
    window.location.assign(data.signedUrl);
  }
  async function now() {
    setBusy(true);
    try {
      await backupNow();
      await files.refetch();
      toast.success("Backed up");
    } catch {
      toast.error("Backup failed.");
    }
    setBusy(false);
  }
  return (
    <section className="rounded-lg border bg-card p-5">
      <div className="flex items-center justify-between gap-3">
        <h2 className="text-lg">Backups</h2>
        <Button size="sm" variant="outline" disabled={busy} onClick={() => void now()}>
          {busy ? "Backing up" : "Back up now"}
        </Button>
      </div>
      {files.data?.length ? (
        <ul className="mt-3 divide-y border-t">
          {files.data.map((f) => (
            <li key={f.name} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>{monthLabel(f.name)}</span>
              <Button size="sm" variant="outline" onClick={() => void download(f.name)}>
                Download
              </Button>
            </li>
          ))}
        </ul>
      ) : (
        <p className="mt-2 text-sm text-muted-foreground">
          {files.isLoading ? "Loading" : "No backups yet."}
        </p>
      )}
    </section>
  );
}
