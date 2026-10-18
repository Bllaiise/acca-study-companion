import { describe, expect, it } from "vitest";
import { nextBooked, totalProgress } from "./acca";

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
