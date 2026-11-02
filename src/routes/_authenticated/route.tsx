import { createFileRoute, Outlet, redirect, useRouteContext } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { supabase } from "@/integrations/supabase/client";
import { AppHeader } from "@/components/AppHeader";
import { PullToRefresh } from "@/components/PullToRefresh";
import { clearPersistedQueries, isOfflineError, lastUser, persistQueries, rememberUser, restoreQueries } from "@/lib/query-persist";

const SAVED = new Set(["exams", "exam", "sessions", "linked-progress"]);

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  // Opens at once with this device's saved data while the session is confirmed in the background;
  // without saved data it waits for the session. Offline, an expired session still opens the saved data.
  beforeLoad: async ({ context }) => {
    const last = lastUser();
    if (last && restoreQueries(context.queryClient, last.id) > 0) {
      void supabase.auth.getSession().then(({ data, error }) => {
        if (data.session) return rememberUser({ id: data.session.user.id, email: data.session.user.email ?? "" });
        if (error && isOfflineError(error.message)) return;
        clearPersistedQueries();
        context.queryClient.clear();
        window.location.assign("/auth");
      });
      return { userId: last.id };
    }
    const { data, error } = await supabase.auth.getSession();
    const user = data.session?.user;
    if (user) {
      rememberUser({ id: user.id, email: user.email ?? "" });
      restoreQueries(context.queryClient, user.id);
      return { userId: user.id };
    }
    if (last && error && isOfflineError(error.message)) return { userId: last.id };
    throw redirect({ to: "/auth" });
  },
  pendingComponent: ShellSkeleton,
  component: Layout,
});

function Layout() {
  const { userId } = useRouteContext({ from: "/_authenticated" });
  const qc = useQueryClient();
  useEffect(() => persistQueries(qc, userId, (key) => SAVED.has(String(key[0]))), [qc, userId]);
  return (
    <div className="min-h-screen">
      <AppHeader />
      <PullToRefresh onRefresh={() => qc.invalidateQueries()} />
      <main className="mx-auto max-w-2xl px-5 pb-16">
        <Outlet />
      </main>
    </div>
  );
}

/** Grey placeholders in the dashboard's layout (no blank screen while opening). */
export function ShellSkeleton() {
  const bar = "rounded-md bg-muted";
  return (
    <div className="min-h-screen" aria-busy="true" aria-label="Loading">
      <div className="border-b" style={{ paddingTop: "env(safe-area-inset-top)" }}>
        <div className="mx-auto flex max-w-2xl items-center gap-2.5 px-5 py-3"><div className={`${bar} size-7`} /><div className={`${bar} h-4 w-36`} /></div>
      </div>
      <main className="mx-auto max-w-2xl space-y-8 px-5 pt-6">
        <div><div className={`${bar} h-3 w-40`} /><div className={`${bar} mt-3 h-12 w-32`} />{[0, 1, 2, 3].map((i) => <div key={i} className={`${bar} mt-5 h-2`} />)}</div>
        <div className="rounded-lg border p-5"><div className={`${bar} h-3 w-20`} /><div className={`${bar} mt-3 h-8 w-24`} /></div>
        <div className="space-y-2">{[0, 1, 2, 3, 4].map((i) => <div key={i} className={`${bar} h-12`} />)}</div>
      </main>
    </div>
  );
}
