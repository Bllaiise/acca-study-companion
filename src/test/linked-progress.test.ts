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
    expect([scorePercent(null), scorePercent(0.615), scorePercent(61.5), scorePercent(0)]).toEqual([
      null,
      62,
      62,
      0,
    ]);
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
