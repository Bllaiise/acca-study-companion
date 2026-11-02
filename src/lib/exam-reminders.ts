// Phone reminders 7 days and 1 day before a booked exam with a set date. A missed day catches up.
// Tested in src/test/exam-reminders.test.ts.

export interface ReminderExam {
  id: string;
  code: string;
  name: string;
  status: string;
  exam_date: string | null;
}
export interface ReminderDue {
  exam: ReminderExam;
  examDate: string;
  stage: 7 | 1;
  days: number;
}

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
    if (e.status !== "booked" || !e.exam_date) continue;
    const days = daysBetween(today, e.exam_date);
    if (days < 0) continue;
    const stage: 7 | 1 | null = days <= 1 ? 1 : days <= 7 ? 7 : null;
    if (stage == null || sent.has(`${e.id}:${e.exam_date}:${stage}`)) continue;
    out.push({ exam: e, examDate: e.exam_date, stage, days });
  }
  return out;
}

export function reminderText(r: ReminderDue): { title: string; body: string } {
  const when = r.days === 0 ? "today" : r.days === 1 ? "tomorrow" : `in ${r.days} days`;
  const date = new Date(`${r.examDate}T12:00:00Z`).toLocaleDateString("en-GB", {
    weekday: "short",
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  });
  return { title: `${r.exam.code} exam ${when}`, body: `${r.exam.name}, ${date}` };
}
