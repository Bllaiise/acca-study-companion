// Study time totals for the Claude connector. Pure, tested in src/test/study-summary.test.ts.

export interface SessionRow {
  exam_id: string;
  studied_on: string;
  minutes: number;
  topic: string | null;
  note: string | null;
}
export interface ExamRef {
  id: string;
  code: string;
  target_hours: number | null;
}

const daysBefore = (today: string, n: number) =>
  new Date(Date.parse(`${today}T00:00:00Z`) - n * 86_400_000).toISOString().slice(0, 10);
const hours = (m: number) => Math.round((m / 60) * 10) / 10;

/** Totals over the last `days` days (today included), per exam, plus all-time hours against target. */
export function summariseSessions(
  sessions: SessionRow[],
  exams: ExamRef[],
  today: string,
  days: number,
  onlyExamId?: string,
) {
  const from = daysBefore(today, days - 1);
  const week = daysBefore(today, 6);
  const rows = sessions.filter((s) => !onlyExamId || s.exam_id === onlyExamId);
  const inRange = rows.filter((s) => s.studied_on >= from && s.studied_on <= today);
  const code = (id: string) => exams.find((e) => e.id === id)?.code ?? "?";
  const perExam = exams
    .filter((e) => !onlyExamId || e.id === onlyExamId)
    .map((e) => {
      const all = rows.filter((s) => s.exam_id === e.id);
      const period = inRange.filter((s) => s.exam_id === e.id);
      return {
        exam: e.code,
        hours_in_period: hours(period.reduce((n, s) => n + s.minutes, 0)),
        sessions_in_period: period.length,
        hours_all_time: hours(all.reduce((n, s) => n + s.minutes, 0)),
        target_hours: e.target_hours,
      };
    })
    .filter((x) => x.hours_all_time > 0 || x.target_hours != null);
  const recent = [...inRange]
    .sort((a, b) => b.studied_on.localeCompare(a.studied_on))
    .slice(0, 20)
    .map((s) => ({
      date: s.studied_on,
      exam: code(s.exam_id),
      minutes: s.minutes,
      topic: s.topic,
      note: s.note,
    }));
  return {
    period: { from, to: today, days },
    hours_in_period: hours(inRange.reduce((n, s) => n + s.minutes, 0)),
    sessions_in_period: inRange.length,
    hours_last_7_days: hours(
      rows
        .filter((s) => s.studied_on >= week && s.studied_on <= today)
        .reduce((n, s) => n + s.minutes, 0),
    ),
    per_exam: perExam,
    recent_sessions: recent,
  };
}
