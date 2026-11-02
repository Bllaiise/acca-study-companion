import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useEffect } from "react";
import { useSuspenseQuery } from "@tanstack/react-query";
import { examsQuery } from "@/lib/queries";
import {
  LEVELS,
  TOTAL_REQUIRED,
  nextBooked,
  progressByLevel,
  sessionLabel,
  totalProgress,
} from "@/lib/acca";
import { format } from "date-fns";
import { Progress } from "@/components/ui/progress";
import { StatusChip } from "@/components/StatusChip";
import { LinkedProgress } from "@/components/LinkedProgress";
import { JobHealth } from "@/components/JobHealth";

export const Route = createFileRoute("/_authenticated/")({
  head: () => ({
    meta: [
      { title: "ACCA Companion" },
      { name: "description", content: "Where you are in the ACCA qualification, at a glance." },
      { property: "og:title", content: "ACCA Companion" },
      {
        property: "og:description",
        content: "Where you are in the ACCA qualification, at a glance.",
      },
    ],
  }),
  loader: ({ context }) => context.queryClient.ensureQueryData(examsQuery),
  pendingComponent: () => <div className="space-y-4 pt-6" aria-busy="true">{[0, 1, 2, 3].map((i) => <div key={i} className="h-12 rounded-md bg-muted" />)}</div>,
  component: Dashboard,
  errorComponent: ({ error }) => (
    <p className="py-10 text-destructive">
      {error instanceof Error ? error.message : String(error)}
    </p>
  ),
  notFoundComponent: () => <p className="py-10">Not found.</p>,
});

function Dashboard() {
  const { data: exams } = useSuspenseQuery(examsQuery);
  const levels = progressByLevel(exams);
  const total = totalProgress(exams);
  const next = nextBooked(exams);
  const navigate = useNavigate();
  // Home Screen shortcuts: /?action=next opens the next booked exam; /?action=log opens its study log
  // (or the first paper being studied when none is booked).
  useEffect(() => {
    const action = new URLSearchParams(window.location.search).get("action");
    if (!action) return;
    window.history.replaceState(window.history.state, "", window.location.pathname);
    const studying = exams.find((e) => e.status === "studying" && e.has_session);
    const target = action === "next" ? next?.exam : (next?.exam ?? studying);
    if (target) void navigate({ to: "/exam/$id", params: { id: target.id }, ...(action === "log" ? { hash: "log" } : {}) });
  }, [exams, next, navigate]);

  return (
    <div className="space-y-10 pt-6">
      <JobHealth />
      <section>
        <p className="text-sm text-muted-foreground">Papers passed or exempt</p>
        <p className="mt-1 text-5xl font-semibold tracking-tight">
          {total}
          <span className="text-2xl text-muted-foreground"> of {TOTAL_REQUIRED}</span>
        </p>
        <div className="mt-6 space-y-4">
          {levels.map((l) => (
            <div key={l.key}>
              <div className="mb-1.5 flex justify-between text-sm">
                <span>{l.label}</span>
                <span className="text-muted-foreground">
                  {l.done} of {l.required}
                </span>
              </div>
              <Progress value={(l.done / l.required) * 100} className="h-2" />
            </div>
          ))}
        </div>
      </section>

      <section className="rounded-lg border bg-card p-5">
        <p className="text-sm text-muted-foreground">Next exam</p>
        {next ? (
          <Link
            to="/exam/$id"
            params={{ id: next.exam.id }}
            className="mt-2 flex items-end justify-between gap-4"
          >
            <div>
              <p className="text-2xl font-semibold">{next.exam.code}</p>
              <p className="text-sm text-muted-foreground">{next.exam.name}</p>
              <p className="text-sm text-muted-foreground">
                {next.exact
                  ? format(next.date, "EEE d MMMM yyyy")
                  : `${next.thisMonth ? "This month" : sessionLabel(next.exam)}, date not set`}
              </p>
            </div>
            <div className="text-right">
              <p className="text-4xl font-semibold text-primary">{next.days}</p>
              <p className="text-sm text-muted-foreground">
                {next.days === 1 ? "day" : "days"}
                {next.thisMonth ? " to month end" : ""}
              </p>
            </div>
          </Link>
        ) : (
          <p className="mt-2">No exam booked.</p>
        )}
      </section>

      <LinkedProgress />

      <section className="rounded-lg border px-4 py-3 text-sm">
        <p className="font-medium">ACCA syllabus changes from 2027</p>
        <p className="text-muted-foreground">
          Current Applied Skills and Strategic Professional exams have last sittings in June 2027.
          Transition credits apply.
        </p>
      </section>

      {LEVELS.map((l) => {
        const rows = exams.filter((e) => e.level === l.key);
        if (!rows.length) return null;
        return (
          <section key={l.key}>
            <h2 className="mb-2 text-lg">{l.label}</h2>
            <ul className="divide-y rounded-lg border bg-card">
              {rows.map((e) => (
                <li key={e.id}>
                  <Link
                    to="/exam/$id"
                    params={{ id: e.id }}
                    className="flex items-center gap-3 px-4 py-3 hover:bg-muted/50"
                  >
                    <span className="w-12 shrink-0 font-medium">{e.code}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate">{e.name}</span>
                      <span className="block text-sm text-muted-foreground">
                        {[sessionLabel(e), e.score != null ? `Score ${e.score}` : ""]
                          .filter(Boolean)
                          .join(", ") || "\u00a0"}
                      </span>
                    </span>
                    <StatusChip status={e.status} />
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
