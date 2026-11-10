import { createFileRoute, Link } from "@tanstack/react-router";
import { useMutation, useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { useEffect, useId, useState } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import { examQuery, sessionsQuery } from "@/lib/queries";
import {
  PASS_MARK,
  STATUS_LABELS,
  STATUS_ORDER,
  isOnDemand,
  monthsFor,
  ukTodayISO,
} from "@/lib/acca";
import { StatusChip } from "@/components/StatusChip";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { format } from "date-fns";
import { CalendarIcon } from "lucide-react";
import { Calendar } from "@/components/ui/calendar";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { parseISODate } from "@/lib/acca";
import { Progress } from "@/components/ui/progress";
import { LinkedProgress } from "@/components/LinkedProgress";
import { isLinkedCode } from "@/lib/linked-progress";
import { isOfflineError, OFFLINE_TEXT } from "@/lib/query-persist";

export const Route = createFileRoute("/_authenticated/exam/$id")({
  head: () => ({
    meta: [
      { title: "Exam | ACCA Companion" },
      { name: "description", content: "Plan and log study for one ACCA exam." },
      { property: "og:title", content: "Exam | ACCA Companion" },
      { property: "og:description", content: "Plan and log study for one ACCA exam." },
    ],
  }),
  loader: ({ context, params }) =>
    Promise.all([
      context.queryClient.ensureQueryData(examQuery(params.id)),
      context.queryClient.ensureQueryData(sessionsQuery(params.id)),
    ]),
  component: ExamPage,
  errorComponent: ({ error }) => (
    <p className="py-10 text-destructive">
      {error instanceof Error ? error.message : String(error)}
    </p>
  ),
  notFoundComponent: () => <p className="py-10">Exam not found.</p>,
});

const selectCls =
  "h-10 w-full rounded-md border border-input bg-background px-3 text-base focus:outline-none focus:ring-2 focus:ring-ring";

function ExamPage() {
  const { id } = Route.useParams();
  const { data: exam } = useSuspenseQuery(examQuery(id));
  const { data: sessions } = useSuspenseQuery(sessionsQuery(id));
  const qc = useQueryClient();
  // Home Screen shortcut "Log study" lands here with #log: go to the study log and focus Minutes.
  useEffect(() => {
    if (window.location.hash !== "#log") return;
    const t = setTimeout(() => {
      document.getElementById("log")?.scrollIntoView({ block: "start" });
      document
        .querySelector<HTMLInputElement>('#log form input[type="number"]')
        ?.focus({ preventScroll: true });
    }, 50);
    return () => clearTimeout(t);
  }, [id]);

  const [form, setForm] = useState({
    status: exam.status,
    session_month: exam.session_month?.toString() ?? "",
    session_year: exam.session_year?.toString() ?? "",
    score: exam.score?.toString() ?? "",
    target_hours: exam.target_hours?.toString() ?? "",
    notes: exam.notes ?? "",
    exam_date: exam.exam_date ?? "",
    results_date: exam.results_date ?? "",
  });

  const save = useMutation({
    mutationFn: async () => {
      const score = form.score === "" ? null : Math.max(0, Math.min(100, Number(form.score)));
      const { error } = await supabase
        .from("exams")
        .update({
          status: form.status,
          session_month: exam.has_session && form.session_month ? Number(form.session_month) : null,
          session_year: exam.has_session && form.session_year ? Number(form.session_year) : null,
          score: exam.has_session ? score : null,
          target_hours: form.target_hours === "" ? null : Number(form.target_hours),
          notes: form.notes || null,
          exam_date: exam.has_session && form.exam_date ? form.exam_date : null,
          results_date: exam.has_session && form.results_date ? form.results_date : null,
        })
        .eq("id", id);
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["exams"] });
      qc.invalidateQueries({ queryKey: ["exam", id] });
      toast.success("Saved");
    },
    onError: (e: Error) => toast.error(isOfflineError(e.message) ? OFFLINE_TEXT : e.message),
  });

  const totalMinutes = sessions.reduce((n, s) => n + s.minutes, 0);
  const hours = totalMinutes / 60;
  const target = exam.target_hours ?? 0;
  const year = new Date().getFullYear();
  const onDemand = isOnDemand(exam.code);
  const years = Array.from({ length: year + 3 - 2018 + 1 }, (_, i) => 2018 + i);

  return (
    <div className="space-y-10 pt-4">
      <div>
        <Link to="/" className="text-sm text-muted-foreground hover:text-foreground">
          Back
        </Link>
        <div className="mt-3 flex items-start justify-between gap-3">
          <div>
            <h1 className="text-3xl">{exam.code}</h1>
            <p className="text-muted-foreground">{exam.name}</p>
          </div>
          <StatusChip status={exam.status} className="mt-2" />
        </div>
      </div>

      <form
        className="space-y-5"
        onSubmit={(e) => {
          e.preventDefault();
          save.mutate();
        }}
      >
        <div className="space-y-1.5">
          <Label htmlFor="status">Status</Label>
          <select
            id="status"
            className={selectCls}
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            {STATUS_ORDER.map((s) => (
              <option key={s} value={s}>
                {STATUS_LABELS[s]}
              </option>
            ))}
          </select>
        </div>
        {exam.has_session && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="month">{onDemand ? "Month" : "Session"}</Label>
                <select
                  id="month"
                  className={selectCls}
                  value={form.session_month}
                  onChange={(e) => setForm({ ...form, session_month: e.target.value })}
                >
                  <option value="">None</option>
                  {monthsFor(exam.code).map((m) => (
                    <option key={m.value} value={m.value}>
                      {m.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="year">Year</Label>
                <select
                  id="year"
                  className={selectCls}
                  value={form.session_year}
                  onChange={(e) => setForm({ ...form, session_year: e.target.value })}
                >
                  <option value="">None</option>
                  {years.map((y) => (
                    <option key={y} value={y}>
                      {y}
                    </option>
                  ))}
                </select>
              </div>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="exam-date">Exam date</Label>
              <div className="flex items-center gap-2">
                <Popover>
                  <PopoverTrigger asChild>
                    <Button
                      id="exam-date"
                      type="button"
                      variant="outline"
                      className="h-10 flex-1 justify-start font-normal"
                    >
                      <CalendarIcon />
                      {form.exam_date ? (
                        format(parseISODate(form.exam_date), "EEE d MMMM yyyy")
                      ) : (
                        <span className="text-muted-foreground">Not set</span>
                      )}
                    </Button>
                  </PopoverTrigger>
                  <PopoverContent className="w-auto p-0" align="start">
                    <Calendar
                      mode="single"
                      weekStartsOn={1}
                      {...(form.exam_date ? { selected: parseISODate(form.exam_date) } : {})}
                      defaultMonth={
                        form.exam_date
                          ? parseISODate(form.exam_date)
                          : form.session_month && form.session_year
                            ? new Date(Number(form.session_year), Number(form.session_month) - 1, 1)
                            : new Date()
                      }
                      onSelect={(d) =>
                        setForm({
                          ...form,
                          exam_date: d ? format(d, "yyyy-MM-dd") : "",
                          ...(d && onDemand
                            ? {
                                session_month: String(d.getMonth() + 1),
                                session_year: String(d.getFullYear()),
                              }
                            : {}),
                        })
                      }
                      className="p-3 pointer-events-auto"
                    />
                  </PopoverContent>
                </Popover>
                {form.exam_date && (
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => setForm({ ...form, exam_date: "" })}
                  >
                    Clear
                  </Button>
                )}
              </div>
            </div>
            {(form.status === "booked" || form.status === "sat") && (
              <div className="space-y-1.5">
                <Label htmlFor="results">Results date</Label>
                <Input
                  id="results"
                  type="date"
                  value={form.results_date}
                  onChange={(e) => setForm({ ...form, results_date: e.target.value })}
                />
              </div>
            )}
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1.5">
                <Label htmlFor="score">Score</Label>
                <Input
                  id="score"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  max={100}
                  value={form.score}
                  onChange={(e) => setForm({ ...form, score: e.target.value })}
                />
                <p className="text-xs text-muted-foreground">Pass mark {PASS_MARK}</p>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="target">Target hours</Label>
                <Input
                  id="target"
                  type="number"
                  inputMode="numeric"
                  min={0}
                  value={form.target_hours}
                  onChange={(e) => setForm({ ...form, target_hours: e.target.value })}
                />
              </div>
            </div>
          </>
        )}
        <div className="space-y-1.5">
          <Label htmlFor="notes">Notes</Label>
          <Textarea
            id="notes"
            rows={4}
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
        </div>
        <Button type="submit" disabled={save.isPending}>
          Save
        </Button>
      </form>

      {isLinkedCode(exam.code) && <LinkedProgress codes={[exam.code]} />}

      {exam.has_session && (
        <section id="log" className="scroll-mt-4 space-y-5">
          <h2 className="text-xl">Study log</h2>
          <div>
            <div className="mb-1.5 flex justify-between text-sm">
              <span>{hours.toFixed(1)} hours logged</span>
              <span className="text-muted-foreground">
                {target ? `Target ${target}` : "No target set"}
              </span>
            </div>
            <Progress value={target ? Math.min(100, (hours / target) * 100) : 0} className="h-2" />
          </div>
          <SessionForm examId={id} />
          <ul className="divide-y rounded-lg border bg-card">
            {sessions.length === 0 && (
              <li className="px-4 py-3 text-muted-foreground">No sessions yet.</li>
            )}
            {sessions.map((s) => (
              <SessionRow key={s.id} s={s} examId={id} />
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

type Session = {
  id: string;
  studied_on: string;
  minutes: number;
  topic: string | null;
  note: string | null;
  source?: string | null;
};

function SessionForm({
  examId,
  initial,
  onDone,
}: {
  examId: string;
  initial?: Session;
  onDone?: () => void;
}) {
  const qc = useQueryClient();
  const fid = useId();
  const today = ukTodayISO();
  const [f, setF] = useState({
    studied_on: initial?.studied_on ?? today,
    minutes: initial?.minutes?.toString() ?? "",
    topic: initial?.topic ?? "",
    note: initial?.note ?? "",
  });
  const m = useMutation({
    mutationFn: async () => {
      const row = {
        studied_on: f.studied_on,
        minutes: Number(f.minutes),
        topic: f.topic || null,
        note: f.note || null,
      };
      const { error } = initial
        ? await supabase.from("study_sessions").update(row).eq("id", initial.id)
        : await supabase.from("study_sessions").insert({ ...row, exam_id: examId });
      if (error) throw error;
    },
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ["sessions", examId] });
      if (!initial) setF({ studied_on: today, minutes: "", topic: "", note: "" });
      onDone?.();
    },
    onError: (e: Error) => toast.error(isOfflineError(e.message) ? OFFLINE_TEXT : e.message),
  });
  return (
    <form
      className="space-y-3 rounded-lg border bg-card p-4"
      onSubmit={(e) => {
        e.preventDefault();
        m.mutate();
      }}
    >
      <div className="grid grid-cols-2 gap-3">
        <div className="space-y-1.5">
          <Label htmlFor={`${fid}-date`}>Date</Label>
          <Input
            id={`${fid}-date`}
            type="date"
            required
            value={f.studied_on}
            onChange={(e) => setF({ ...f, studied_on: e.target.value })}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor={`${fid}-minutes`}>Minutes</Label>
          <Input
            id={`${fid}-minutes`}
            type="number"
            inputMode="numeric"
            min={1}
            required
            value={f.minutes}
            onChange={(e) => setF({ ...f, minutes: e.target.value })}
          />
        </div>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${fid}-topic`}>Topic</Label>
        <Input
          id={`${fid}-topic`}
          value={f.topic}
          onChange={(e) => setF({ ...f, topic: e.target.value })}
        />
      </div>
      <div className="space-y-1.5">
        <Label htmlFor={`${fid}-note`}>Note</Label>
        <Input
          id={`${fid}-note`}
          value={f.note}
          onChange={(e) => setF({ ...f, note: e.target.value })}
        />
      </div>
      <div className="flex gap-2">
        <Button type="submit" disabled={m.isPending}>
          {initial ? "Save" : "Add session"}
        </Button>
        {onDone && (
          <Button type="button" variant="ghost" onClick={onDone}>
            Cancel
          </Button>
        )}
      </div>
    </form>
  );
}

function SessionRow({ s, examId }: { s: Session; examId: string }) {
  const qc = useQueryClient();
  const [editing, setEditing] = useState(false);
  const del = useMutation({
    mutationFn: async () => {
      const { error } = await supabase.from("study_sessions").delete().eq("id", s.id);
      if (error) throw error;
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["sessions", examId] }),
    onError: (e: Error) =>
      toast.error(
        isOfflineError(e.message) ? OFFLINE_TEXT : e.message || "Could not delete session",
      ),
  });
  if (editing)
    return (
      <li className="p-2">
        <SessionForm examId={examId} initial={s} onDone={() => setEditing(false)} />
      </li>
    );
  const date = new Date(s.studied_on + "T00:00:00").toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
  return (
    <li className="flex items-start gap-3 px-4 py-3">
      <div className="min-w-0 flex-1">
        <p>
          {s.topic || "Study"}
          <span className="text-muted-foreground">, {s.minutes} min</span>
        </p>
        <p className="text-sm text-muted-foreground">
          {date}
          {s.note ? `. ${s.note}` : ""}
        </p>
      </div>
      {s.source === "tracked" ? (
        <span className="text-sm text-muted-foreground">Tracked</span>
      ) : (
        <>
          <button className="text-sm text-primary" onClick={() => setEditing(true)}>
            Edit
          </button>
          <button
            className="text-sm text-destructive"
            onClick={() => {
              if (confirm("Delete this session?")) del.mutate();
            }}
          >
            Delete
          </button>
        </>
      )}
    </li>
  );
}
