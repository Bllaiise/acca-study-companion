import { describe, expect, it } from "vitest";
import { summariseSessions } from "@/lib/study-summary";

const exams = [
  { id: "tx", code: "TX", target_hours: 100 },
  { id: "fr", code: "FR", target_hours: null },
  { id: "bt", code: "BT", target_hours: null },
];
const s = (exam_id: string, studied_on: string, minutes: number) => ({
  exam_id,
  studied_on,
  minutes,
  topic: null,
  note: null,
});
const sessions = [
  s("tx", "2026-11-02", 90),
  s("tx", "2026-10-27", 60),
  s("fr", "2026-10-20", 120),
  s("tx", "2026-09-01", 300),
];

describe("study summary", () => {
  it("totals a period, the last 7 days and all time per exam", () => {
    const r = summariseSessions(sessions, exams, "2026-11-02", 30);
    expect(r.period).toEqual({ from: "2026-10-04", to: "2026-11-02", days: 30 });
    expect([r.hours_in_period, r.sessions_in_period, r.hours_last_7_days]).toEqual([4.5, 3, 2.5]);
    expect(r.per_exam).toEqual([
      {
        exam: "TX",
        hours_in_period: 2.5,
        sessions_in_period: 2,
        hours_all_time: 7.5,
        target_hours: 100,
      },
      {
        exam: "FR",
        hours_in_period: 2,
        sessions_in_period: 1,
        hours_all_time: 2,
        target_hours: null,
      },
    ]);
    expect(r.recent_sessions.map((x) => x.date)).toEqual([
      "2026-11-02",
      "2026-10-27",
      "2026-10-20",
    ]);
  });
  it("filters to one exam", () => {
    const r = summariseSessions(sessions, exams, "2026-11-02", 7, "tx");
    expect([r.hours_in_period, r.per_exam.length, r.recent_sessions.length]).toEqual([2.5, 1, 2]);
  });
});
