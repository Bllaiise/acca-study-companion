export type ExamStatus =
  | "not_started"
  | "studying"
  | "booked"
  | "sat"
  | "passed"
  | "exempt"
  | "failed"
  | "not_taking";

export const STATUS_LABELS: Record<ExamStatus, string> = {
  not_started: "Not started",
  studying: "Studying",
  booked: "Booked",
  sat: "Sat, awaiting result",
  passed: "Passed",
  exempt: "Exempt",
  failed: "Failed",
  not_taking: "Not taking",
};

export const STATUS_ORDER = Object.keys(STATUS_LABELS) as ExamStatus[];

export type Level = "applied_knowledge" | "applied_skills" | "essentials" | "options" | "other";

export const LEVELS: { key: Level; label: string; required: number }[] = [
  { key: "applied_knowledge", label: "Applied Knowledge", required: 3 },
  { key: "applied_skills", label: "Applied Skills", required: 6 },
  { key: "essentials", label: "Strategic Professional, Essentials", required: 2 },
  { key: "options", label: "Strategic Professional, Options", required: 2 },
  { key: "other", label: "Also", required: 0 },
];

export const TOTAL_REQUIRED = 13;
export const PASS_MARK = 50;
export const SESSION_MONTHS = [
  { value: 3, label: "March" },
  { value: 6, label: "June" },
  { value: 9, label: "September" },
  { value: 12, label: "December" },
];

export interface ExamLike {
  level: string;
  status: string;
  session_month: number | null;
  session_year: number | null;
  exam_date?: string | null;
}

export const isDone = (s: string) => s === "passed" || s === "exempt";

/** Passed or exempt papers per level, capped at the required count. Not taking papers never count. */
export function progressByLevel(exams: ExamLike[]) {
  return LEVELS.filter((l) => l.required > 0).map((l) => {
    const done = exams.filter((e) => e.level === l.key && isDone(e.status)).length;
    return { ...l, done: Math.min(done, l.required) };
  });
}

export function totalProgress(exams: ExamLike[]) {
  return progressByLevel(exams).reduce((n, l) => n + l.done, 0);
}

export function parseISODate(d: string): Date {
  const [y, m, day] = d.split("-").map(Number);
  return new Date(y!, m! - 1, day!);
}

/** Exact exam date when set, otherwise the first day of the session month (approximate). */
export function examDate(e: ExamLike): { date: Date; exact: boolean } | null {
  if (e.exam_date) return { date: parseISODate(e.exam_date), exact: true };
  if (!e.session_month || !e.session_year) return null;
  return { date: new Date(e.session_year, e.session_month - 1, 1), exact: false };
}

export function sessionDate(e: ExamLike): Date | null {
  return examDate(e)?.date ?? null;
}

export function sessionLabel(e: ExamLike): string {
  const m = SESSION_MONTHS.find((s) => s.value === e.session_month);
  return m && e.session_year ? `${m.label} ${e.session_year}` : "";
}

export function nextBooked<T extends ExamLike>(exams: T[], today = new Date()) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const upcoming = exams
    .filter((e) => e.status === "booked")
    .map((e) => ({ exam: e, d: examDate(e) }))
    .filter((x): x is { exam: T; d: { date: Date; exact: boolean } } => !!x.d && x.d.date >= start)
    .map((x) => ({ exam: x.exam, date: x.d.date, exact: x.d.exact }))
    .sort((a, b) => a.date.getTime() - b.date.getTime());
  const first = upcoming[0];
  if (!first) return null;
  const days = Math.round((first.date.getTime() - start.getTime()) / 86400000);
  return { ...first, days };
}
