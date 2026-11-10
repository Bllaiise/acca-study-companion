// Phone reminders 7 days and 1 day before a booked exam with a set date, and on results day. A missed day catches up.
// Tested in src/test/exam-reminders.test.ts.

export interface ReminderExam {
  id: string;
  code: string;
  name: string;
  status: string;
  exam_date: string | null;
  results_date?: string | null;
}
export interface ReminderDue {
  exam: ReminderExam;
  examDate: string;
  /** 7 and 1: days before the exam. 0: results day (examDate is then the results date). */
  stage: 7 | 1 | 0;
  days: number;
}

/** Results reminders are sent on the day, or caught up within 2 days, for papers sat or booked. */
const RESULTS_CATCH_UP = 2;

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

/** sent: keys "examId:examDate:stage" already sent. today: UK date (yyyy-MM-dd). */
export function remindersDue(
  exams: ReminderExam[],
  sent: Set<string>,
  today: string,
): ReminderDue[] {
  const out: ReminderDue[] = [];
  for (const e of exams) {
    if (e.status !== "booked" || !e.exam_date) continue; // exam-day stages
    const days = daysBetween(today, e.exam_date);
    if (days < 0) continue;
    const stage: 7 | 1 | null = days <= 1 ? 1 : days <= 7 ? 7 : null;
    if (stage == null || sent.has(`${e.id}:${e.exam_date}:${stage}`)) continue;
    out.push({ exam: e, examDate: e.exam_date, stage, days });
  }
  for (const e of exams) {
    if (!e.results_date || !["booked", "sat"].includes(e.status)) continue;
    const late = -daysBetween(today, e.results_date);
    if (late < 0 || late > RESULTS_CATCH_UP || sent.has(`${e.id}:${e.results_date}:0`)) continue;
    out.push({ exam: e, examDate: e.results_date, stage: 0, days: -late });
  }
  return out;
}

export function reminderText(r: ReminderDue): { title: string; body: string } {
  if (r.stage === 0)
    return {
      title: `${r.exam.code} results day`,
      body: `${r.exam.name}. Results are out today on myACCA.`,
    };
  const when = r.days === 0 ? "today" : r.days === 1 ? "tomorrow" : `in ${r.days} days`;
  const date = new Date(`${r.examDate}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return { title: `${r.exam.code} exam ${when}`, body: `${r.exam.name}, ${date}` };
}
