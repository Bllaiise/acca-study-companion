import { useQuery } from "@tanstack/react-query";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { MCP_URL } from "@/lib/oauth";

const ukDate = (iso: string) =>
  new Date(iso).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Europe/London",
  });

export function ClaudeConnector() {
  const conns = useQuery({
    queryKey: ["connections"],
    queryFn: async () => {
      const { data, error } = await supabase.rpc("my_connections");
      if (error) throw error;
      return data;
    },
  });
  async function revoke(id: string) {
    const { error } = await supabase.rpc("revoke_connection", { _id: id });
    if (error) {
      toast.error("Could not revoke.");
      return;
    }
    toast.success("Disconnected");
    await conns.refetch();
  }
  return (
    <section className="rounded-lg border bg-card p-5">
      <h2 className="text-lg">Claude</h2>
      <div className="mt-3 flex items-center gap-2">
        <code className="min-w-0 flex-1 truncate rounded-md bg-muted px-2.5 py-2 text-xs">
          {MCP_URL}
        </code>
        <Button
          size="sm"
          variant="outline"
          onClick={() =>
            void navigator.clipboard?.writeText(MCP_URL).then(() => toast.success("Copied"))
          }
        >
          Copy
        </Button>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Claude: Settings, Connectors, Add custom connector.
      </p>
      {(conns.data?.length ?? 0) > 0 && (
        <ul className="mt-3 divide-y border-t">
          {conns.data!.map((c) => (
            <li key={c.id} className="flex items-center gap-3 py-2 text-sm">
              <div className="min-w-0 flex-1">
                <p className="truncate font-medium">
                  {c.client_name ?? "Claude"}{" "}
                  <span className="font-normal text-muted-foreground">
                    · {c.redirect_host ?? "?"}
                  </span>
                </p>
                <p className="text-xs text-muted-foreground">
                  Connected {ukDate(c.created_at)}
                  {c.last_used_at ? ` · used ${ukDate(c.last_used_at)}` : ""}
                </p>
              </div>
              <Button size="sm" variant="outline" onClick={() => void revoke(c.id)}>
                Revoke
              </Button>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
