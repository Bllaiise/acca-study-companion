// ACCA lines on Blaise's Today page: days to the next exam and study hours this week. Pure, tested in src/test/acca-hub.test.ts.
import { nextBooked, parseISODate, type ExamLike } from "@/lib/acca";
import type { HubItem } from "@/lib/hub";

/** Monday of the week containing `today` (yyyy-MM-dd). */
export function weekStartISO(today: string): string {
  const d = new Date(`${today}T00:00:00Z`);
  const back = (d.getUTCDay() + 6) % 7;
  return new Date(d.getTime() - back * 86_400_000).toISOString().slice(0, 10);
}

/** Hours studied from Monday to today, to one decimal place. */
export function hoursThisWeek(sessions: { studied_on: string; minutes: number }[], today: string): number {
  const from = weekStartISO(today);
  const minutes = sessions.filter((s) => s.studied_on >= from && s.studied_on <= today).reduce((n, s) => n + Number(s.minutes), 0);
  return Math.round((minutes / 60) * 10) / 10;
}

export function accaHubItems(exams: (ExamLike & { code: string })[], sessions: { studied_on: string; minutes: number }[], today: string, appUrl: string): HubItem[] {
  const next = nextBooked(exams, parseISODate(today));
  const exam: HubItem = next
    ? {
        key: "next_exam", label: `Next exam: ${next.exam.code}`,
        value: next.thisMonth ? `This month, ${next.days} ${next.days === 1 ? "day" : "days"} left` : `${next.days} ${next.days === 1 ? "day" : "days"}`,
        tone: next.days <= 14 ? "warn" : "neutral", href: `${appUrl}/`,
      }
    : { key: "next_exam", label: "Next exam", value: "None booked", tone: "neutral", href: `${appUrl}/` };
  const hours = hoursThisWeek(sessions, today);
  return [exam, { key: "hours_week", label: "Hours this week", value: hours.toFixed(1), tone: hours > 0 ? "good" : "neutral", href: `${appUrl}/` }];
}
