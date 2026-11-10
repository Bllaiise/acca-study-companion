import { describe, expect, it, vi } from "vitest";
import {
  fetchLinked,
  hoursMinutes,
  isLinkedCode,
  parseLinkedProgress,
  scorePercent,
} from "@/lib/linked-progress";

const sample = {
  exam: "ATX",
  chapters: { total: 30, complete: 4 },
  lessons: { total: 120, read: 37 },
  cards: { total: 400, reviewed30d: 152 },
  questions: { attempted: 25, avgScore: 61.5 },
  minutesLast7d: 340,
  updatedAt: "2026-11-02T07:00:00Z",
  secretStuff: "dropped",
};

const json = (body: unknown, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

describe("linked progress", () => {
  it("parses the agreed shape and drops extra fields", () => {
    const p = parseLinkedProgress(sample)!;
    expect(p).toEqual({
      exam: "ATX",
      chapters: { total: 30, complete: 4 },
      lessons: { total: 120, read: 37 },
      cards: { total: 400, reviewed30d: 152 },
      questions: { attempted: 25, avgScore: 61.5 },
      minutesLast7d: 340,
      updatedAt: "2026-11-02T07:00:00Z",
    });
    expect(
      parseLinkedProgress({
        ...sample,
        minutesLast7d: null,
        questions: { attempted: 0, avgScore: null },
      }),
    ).toMatchObject({ minutesLast7d: null, questions: { avgScore: null } });
  });
  it("rejects wrong shapes", () => {
    expect(parseLinkedProgress(null)).toBeNull();
    expect(parseLinkedProgress([])).toBeNull();
    expect(parseLinkedProgress({ ...sample, chapters: { total: "30", complete: 4 } })).toBeNull();
    expect(parseLinkedProgress({ ...sample, lessons: undefined })).toBeNull();
    expect(parseLinkedProgress({ ...sample, cards: { total: -1, reviewed30d: 0 } })).toBeNull();
  });
  it("fetches configured sources with a mocked fetch, one failure does not stop the other", async () => {
    const fetchMock = vi.fn(async (url: string | URL | Request, _init?: RequestInit) => {
      const u = String(url);
      if (u.includes("atx")) return json(sample);
      if (u.includes("aa")) return json({ error: "nope" }, 404);
      throw new Error("unexpected");
    });
    const r = await fetchLinked(
      { ATX: "https://atx.example/p", AA: "https://aa.example/p" },
      fetchMock as unknown as typeof fetch,
    );
    expect(r.rows.map((x) => x.exam_code)).toEqual(["ATX"]);
    expect(r.problems).toEqual(["AA progress (HTTP 404)"]);
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const init = fetchMock.mock.calls[0]![1] as RequestInit | undefined;
    expect(new Headers(init?.headers).get("x-progress-secret")).toBeNull();
  });
  it("reports bad data and unreachable sources, and skips missing ones", async () => {
    const r = await fetchLinked(
      { ATX: "https://atx.example/p", AA: "https://aa.example/p" },
      (async (url: string) => {
        if (String(url).includes("atx")) return json({ hello: 1 });
        throw new TypeError("network");
      }) as unknown as typeof fetch,
    );
    expect(r).toEqual({
      rows: [],
      problems: ["AA progress (unreachable)", "ATX progress (bad data)"],
    });
    const none = vi.fn();
    expect(await fetchLinked({}, none as unknown as typeof fetch)).toEqual({
      rows: [],
      problems: [],
    });
    expect(none).not.toHaveBeenCalled();
  });
  it("formats scores and minutes", () => {
    expect([null, 0.6, 1, 61.5, 100].map(scorePercent)).toEqual([null, 1, 1, 62, 100]);
    expect([hoursMinutes(45), hoursMinutes(60), hoursMinutes(340)]).toEqual([
      "45m",
      "1h",
      "5h 40m",
    ]);
    expect([
      isLinkedCode("ATX"),
      isLinkedCode("AA"),
      isLinkedCode("AAA"),
      isLinkedCode(null),
    ]).toEqual([true, true, false, false]);
  });
});

import { trackedSessions } from "@/lib/linked-progress";
describe("tracked study days", () => {
  it("parses days, drops bad ones and merges duplicates", () => {
    const p = parseLinkedProgress({
      ...sample,
      days: [
        { day: "2026-11-08", minutes: 30 },
        { day: "2026-11-09", minutes: 0 },
        { day: "bad", minutes: 10 },
        { day: "2026-11-07", minutes: 45 },
        { day: "2026-11-08", minutes: 35 },
        { day: "2026-11-06", minutes: 5000 },
      ],
    })!;
    expect(p.days).toEqual([
      { day: "2026-11-07", minutes: 45 },
      { day: "2026-11-08", minutes: 35 },
    ]);
    expect(parseLinkedProgress(sample)!.days).toBeUndefined();
  });
  it("turns days into tracked sessions from the window start", () => {
    const rows = trackedSessions(
      [
        { day: "2026-09-01", minutes: 20 },
        { day: "2026-11-07", minutes: 45 },
      ],
      { id: "e1", user_id: "u1", code: "ATX" },
      "2026-09-11",
    );
    expect(rows).toEqual([
      {
        exam_id: "e1",
        user_id: "u1",
        studied_on: "2026-11-07",
        minutes: 45,
        topic: "Tracked in ATX app",
        source: "tracked",
      },
    ]);
  });
});
