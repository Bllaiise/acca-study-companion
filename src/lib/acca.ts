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
  { key: "other", label: "Professional Ethics", required: 0 },
];

export const TOTAL_REQUIRED = 13;
export const PASS_MARK = 50;
const MONTH_NAMES = [
  "January", "February", "March", "April", "May", "June",
  "July", "August", "September", "October", "November", "December",
];
export const ALL_MONTHS = MONTH_NAMES.map((label, i) => ({ value: i + 1, label }));
export const SESSION_MONTHS = ALL_MONTHS.filter((m) => [3, 6, 9, 12].includes(m.value));

/** On-demand computer-based exams: can be sat in any month. */
export const ON_DEMAND_CODES = ["BT", "MA", "FA", "LW"];
export const isOnDemand = (code: string | null | undefined) => !!code && ON_DEMAND_CODES.includes(code);
export const monthsFor = (code: string | null | undefined) => (isOnDemand(code) ? ALL_MONTHS : SESSION_MONTHS);

/** Today's date in the UK (Europe/London) as yyyy-MM-dd. */
export function ukTodayISO(now = new Date()): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/London", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

export interface ExamLike {
  code?: string;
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

/** Exact exam date when set, otherwise the whole session month (start to last day). */
export function examDate(e: ExamLike): { date: Date; end: Date; exact: boolean } | null {
  if (e.exam_date) {
    const d = parseISODate(e.exam_date);
    return { date: d, end: d, exact: true };
  }
  if (!e.session_month || !e.session_year) return null;
  return {
    date: new Date(e.session_year, e.session_month - 1, 1),
    end: new Date(e.session_year, e.session_month, 0),
    exact: false,
  };
}

export function sessionDate(e: ExamLike): Date | null {
  return examDate(e)?.date ?? null;
}

export function sessionLabel(e: ExamLike): string {
  const m = ALL_MONTHS.find((s) => s.value === e.session_month);
  return m && e.session_year ? `${m.label} ${e.session_year}` : "";
}

const dayDiff = (a: Date, b: Date) => Math.round((b.getTime() - a.getTime()) / 86400000);

/**
 * Nearest booked exam. Without an exact date the booking covers the whole month:
 * during that month it stays visible with thisMonth = true and days counted to month end.
 */
export function nextBooked<T extends ExamLike>(exams: T[], today: Date = parseISODate(ukTodayISO())) {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate());
  const upcoming = exams
    .filter((e) => e.status === "booked")
    .map((e) => ({ exam: e, d: examDate(e) }))
    .filter((x): x is { exam: T; d: { date: Date; end: Date; exact: boolean } } => !!x.d && x.d.end >= start)
    .map((x) => ({ exam: x.exam, date: x.d.date, end: x.d.end, exact: x.d.exact }))
    .sort((a, b) => a.date.getTime() - b.date.getTime() || a.end.getTime() - b.end.getTime());
  const first = upcoming[0];
  if (!first) return null;
  const thisMonth = !first.exact && first.date <= start;
  const days = thisMonth ? dayDiff(start, first.end) : dayDiff(start, first.date);
  return { ...first, days, thisMonth };
}
