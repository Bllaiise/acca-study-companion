import { describe, expect, it } from "vitest";
import { LEVELS, isOnDemand, monthsFor, nextBooked, sessionLabel, totalProgress, ukTodayISO } from "./acca";

const e = (level: string, status: string, m: number | null = null, y: number | null = null) => ({
  level,
  status,
  session_month: m,
  session_year: y,
});

describe("progress", () => {
  it("counts passed and exempt only", () => {
    expect(totalProgress([e("applied_knowledge", "passed"), e("applied_knowledge", "exempt"), e("applied_knowledge", "sat")])).toBe(2);
  });
  it("caps options at 2 and ignores not taking", () => {
    expect(
      totalProgress([e("options", "passed"), e("options", "passed"), e("options", "passed"), e("options", "not_taking")]),
    ).toBe(2);
  });
  it("ignores EPSM", () => {
    expect(totalProgress([e("other", "passed")])).toBe(0);
  });
});

describe("next exam", () => {
  it("picks nearest booked and counts days", () => {
    const r = nextBooked([e("x", "booked", 12, 2026), e("x", "booked", 3, 2027)], new Date(2026, 10, 1));
    expect(r?.exam.session_month).toBe(12);
    expect(r?.days).toBe(30);
    expect(r?.exact).toBe(false);
  });
  it("uses exact exam date when set and skips past dates", () => {
    const r = nextBooked(
      [
        { ...e("x", "booked", 6, 2027), exam_date: "2027-06-07" },
        { ...e("x", "booked", 3, 2027), exam_date: "2027-03-01" },
        { ...e("x", "booked", 12, 2026), exam_date: "2026-12-02" },
      ],
      new Date(2027, 4, 24),
    );
    expect(r?.exact).toBe(true);
    expect(r?.days).toBe(14);
    expect(r?.date.getDate()).toBe(7);
  });
});

describe("month-only bookings", () => {
  it("keeps a booked month visible after the 1st and counts to month end", () => {
    const r = nextBooked([e("x", "booked", 12, 2026)], new Date(2026, 11, 10));
    expect(r?.thisMonth).toBe(true);
    expect(r?.days).toBe(21);
  });
  it("shows 0 days on the last day of the month", () => {
    const r = nextBooked([e("x", "booked", 12, 2026)], new Date(2026, 11, 31));
    expect(r?.thisMonth).toBe(true);
    expect(r?.days).toBe(0);
  });
  it("drops the booking once the month is over", () => {
    expect(nextBooked([e("x", "booked", 12, 2026)], new Date(2027, 0, 1))).toBeNull();
  });
  it("counts to the 1st for a future month", () => {
    const r = nextBooked([e("x", "booked", 3, 2027)], new Date(2027, 1, 20));
    expect(r?.thisMonth).toBe(false);
    expect(r?.days).toBe(9);
  });
});

describe("on-demand exams", () => {
  it("BT, MA, FA and LW allow any month", () => {
    for (const c of ["BT", "MA", "FA", "LW"]) {
      expect(isOnDemand(c)).toBe(true);
      expect(monthsFor(c)).toHaveLength(12);
    }
    expect(monthsFor("PM").map((m) => m.value)).toEqual([3, 6, 9, 12]);
  });
  it("labels any month", () => {
    expect(sessionLabel(e("applied_knowledge", "booked", 1, 2027))).toBe("January 2027");
  });
});

describe("UK date", () => {
  it("uses Europe/London, not UTC", () => {
    expect(ukTodayISO(new Date("2026-06-30T23:30:00Z"))).toBe("2026-07-01");
    expect(ukTodayISO(new Date("2026-12-31T23:30:00Z"))).toBe("2026-12-31");
  });
});

describe("labels", () => {
  it("EPSM group is Professional Ethics", () => {
    expect(LEVELS.find((l) => l.key === "other")?.label).toBe("Professional Ethics");
  });
});
