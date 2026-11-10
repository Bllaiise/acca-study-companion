import { describe, expect, it } from "vitest";
import { reminderText, remindersDue } from "@/lib/exam-reminders";

const ex = (id: string, exam_date: string | null, status = "booked") => ({
  id,
  code: id.toUpperCase(),
  name: `${id} paper`,
  status,
  exam_date,
});

describe("exam reminders", () => {
  const exams = [
    ex("a", "2026-11-09"),
    ex("b", "2026-11-03"),
    ex("c", "2026-11-20"),
    ex("d", "2026-11-05", "studying"),
    ex("e", null),
    ex("f", "2026-11-01"),
  ];
  it("sends the 7-day reminder within a week and the 1-day reminder the day before or on the day", () => {
    const due = remindersDue(exams, new Set(), "2026-11-02");
    expect(due.map((d) => [d.exam.id, d.stage, d.days])).toEqual([
      ["a", 7, 7],
      ["b", 1, 1],
    ]);
  });
  it("does not repeat a sent reminder, but a moved exam is reminded again", () => {
    expect(
      remindersDue([ex("a", "2026-11-09")], new Set(["a:2026-11-09:7"]), "2026-11-02"),
    ).toEqual([]);
    expect(
      remindersDue([ex("a", "2026-11-08")], new Set(["a:2026-11-09:7"]), "2026-11-02"),
    ).toHaveLength(1);
  });
  it("catches up after a missed day", () => {
    expect(
      remindersDue([ex("a", "2026-11-09")], new Set(), "2026-11-04").map((d) => d.stage),
    ).toEqual([7]);
    expect(
      remindersDue([ex("a", "2026-11-09")], new Set(["a:2026-11-09:7"]), "2026-11-09").map(
        (d) => d.stage,
      ),
    ).toEqual([1]);
  });
  it("writes short text", () => {
    const [d] = remindersDue([ex("tx", "2026-11-03")], new Set(), "2026-11-02");
    expect(reminderText(d!)).toEqual({ title: "TX exam tomorrow", body: "tx paper, Tue 3 Nov" });
    const [w] = remindersDue([ex("tx", "2026-11-09")], new Set(), "2026-11-02");
    expect(reminderText(w!).title).toBe("TX exam in 7 days");
  });
});

describe("results day", () => {
  const r = (status: string, results_date: string | null) => ({
    ...ex("r", null, status),
    results_date,
  });
  it("reminds on results day for a sat or booked paper, catching up 2 days", () => {
    expect(
      remindersDue([r("sat", "2026-11-10")], new Set(), "2026-11-10").map((d) => [
        d.stage,
        d.examDate,
      ]),
    ).toEqual([[0, "2026-11-10"]]);
    expect(remindersDue([r("booked", "2026-11-10")], new Set(), "2026-11-12")).toHaveLength(1);
    expect(remindersDue([r("sat", "2026-11-10")], new Set(), "2026-11-13")).toHaveLength(0);
    expect(remindersDue([r("sat", "2026-11-10")], new Set(), "2026-11-09")).toHaveLength(0);
  });
  it("not for passed papers, nor twice", () => {
    expect(remindersDue([r("passed", "2026-11-10")], new Set(), "2026-11-10")).toHaveLength(0);
    expect(
      remindersDue([r("sat", "2026-11-10")], new Set(["r:2026-11-10:0"]), "2026-11-10"),
    ).toHaveLength(0);
  });
  it("says results are out", () => {
    const [d] = remindersDue([r("sat", "2026-11-10")], new Set(), "2026-11-10");
    expect(reminderText(d!).title).toBe("R results day");
  });
});
