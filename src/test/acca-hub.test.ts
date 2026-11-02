import { describe, expect, it } from "vitest";
import { accaHubItems, hoursThisWeek, weekStartISO } from "@/lib/acca-hub";

const exam = (code: string, status: string, exam_date: string | null, session_month: number | null = null, session_year: number | null = null) =>
  ({ code, level: "applied_skills", status, exam_date, session_month, session_year });

describe("ACCA hub summary", () => {
  it("weeks start on Monday", () => {
    expect(weekStartISO("2026-11-02")).toBe("2026-11-02"); // Monday
    expect(weekStartISO("2026-11-08")).toBe("2026-11-02"); // Sunday
    expect(weekStartISO("2026-01-01")).toBe("2025-12-29"); // across a year end
  });
  it("adds this week's minutes only", () => {
    const s = [{ studied_on: "2026-11-01", minutes: 600 }, { studied_on: "2026-11-02", minutes: 90 }, { studied_on: "2026-11-04", minutes: 45 }, { studied_on: "2026-11-05", minutes: 30 }];
    expect(hoursThisWeek(s, "2026-11-04")).toBe(2.3);
  });
  it("gives days to the next booked exam and hours this week", () => {
    const items = accaHubItems([exam("FR", "booked", "2026-12-07"), exam("AA", "booked", "2027-03-02"), exam("PM", "passed", null)], [{ studied_on: "2026-11-02", minutes: 120 }], "2026-11-02", "https://acca.test");
    expect(items).toEqual([
      { key: "next_exam", label: "Next exam: FR", value: "35 days", tone: "neutral", href: "https://acca.test/" },
      { key: "hours_week", label: "Hours this week", value: "2.0", tone: "good", href: "https://acca.test/" },
    ]);
  });
  it("warns inside two weeks and says when nothing is booked", () => {
    expect(accaHubItems([exam("FR", "booked", "2026-11-10")], [], "2026-11-02", "x")[0]).toMatchObject({ value: "8 days", tone: "warn" });
    expect(accaHubItems([exam("FR", "studying", null)], [], "2026-11-02", "x")[0]).toMatchObject({ label: "Next exam", value: "None booked" });
  });
});
