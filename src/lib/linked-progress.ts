// Linked progress from the ATX and AA study apps: aggregate counts only. Pure, tested in src/test/linked-progress.test.ts.
// The source URLs live in linked-progress.server.ts (server only).

export const LINKED_CODES = ["ATX", "AA"] as const;
export type LinkedCode = (typeof LINKED_CODES)[number];
export const isLinkedCode = (c: string | null | undefined): c is LinkedCode =>
  !!c && (LINKED_CODES as readonly string[]).includes(c);

export interface LinkedProgress {
  exam: string;
  chapters: { total: number; complete: number };
  lessons: { total: number; read: number };
  cards: { total: number; reviewed30d: number };
  questions: { attempted: number; avgScore: number | null };
  minutesLast7d: number | null;
  /** Study time the app tracked itself, per day (recent days only). Absent from older versions. */
  days?: { day: string; minutes: number }[];
  updatedAt: string | null;
}

const int = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 ? Math.round(v) : null;
const num = (v: unknown): number | null => (typeof v === "number" && Number.isFinite(v) ? v : null);
const obj = (v: unknown): Record<string, unknown> | null =>
  v && typeof v === "object" && !Array.isArray(v) ? (v as Record<string, unknown>) : null;

/** Check and normalise one response. Returns null when the shape is wrong. Extra fields are dropped. */
export function parseLinkedProgress(raw: unknown): LinkedProgress | null {
  const o = obj(raw);
  if (!o) return null;
  const ch = obj(o["chapters"]),
    le = obj(o["lessons"]),
    ca = obj(o["cards"]),
    qu = obj(o["questions"]);
  if (!ch || !le || !ca || !qu) return null;
  const parts = {
    chT: int(ch["total"]),
    chC: int(ch["complete"]),
    leT: int(le["total"]),
    leR: int(le["read"]),
    caT: int(ca["total"]),
    caR: int(ca["reviewed30d"]),
    qA: int(qu["attempted"]),
  };
  if (Object.values(parts).some((v) => v == null)) return null;
  const avg = num(qu["avgScore"]);
  const mins = o["minutesLast7d"] == null ? null : int(o["minutesLast7d"]);
  const updated =
    typeof o["updatedAt"] === "string" && !Number.isNaN(Date.parse(o["updatedAt"]))
      ? o["updatedAt"]
      : null;
  return {
    exam: typeof o["exam"] === "string" ? o["exam"].slice(0, 20) : "",
    chapters: { total: parts.chT!, complete: parts.chC! },
    lessons: { total: parts.leT!, read: parts.leR! },
    cards: { total: parts.caT!, reviewed30d: parts.caR! },
    questions: { attempted: parts.qA!, avgScore: avg },
    minutesLast7d: mins,
    ...(Array.isArray(o["days"]) ? { days: parseDays(o["days"]) } : {}),
    updatedAt: updated,
  };
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
function parseDays(v: unknown[]): { day: string; minutes: number }[] {
  const out = new Map<string, number>();
  for (const d of v) {
    const r = obj(d);
    const day = typeof r?.["day"] === "string" ? r["day"] : "";
    const m = int(r?.["minutes"]);
    if (DAY.test(day) && m != null && m > 0 && m <= 1440) out.set(day, m);
  }
  return [...out]
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([day, minutes]) => ({ day, minutes }));
}

/** Sessions to store for a paper from its app's tracked days. They replace earlier tracked sessions on or after `from`. */
export function trackedSessions(
  days: { day: string; minutes: number }[],
  exam: { id: string; user_id: string; code: string },
  from: string,
) {
  return days
    .filter((d) => d.day >= from && d.minutes > 0)
    .map((d) => ({
      exam_id: exam.id,
      user_id: exam.user_id,
      studied_on: d.day,
      minutes: d.minutes,
      topic: `Tracked in ${exam.code} app`,
      source: "tracked" as const,
    }));
}

export type Sources = Partial<Record<LinkedCode, string>>;
export interface FetchOutcome {
  rows: { exam_code: LinkedCode; data: LinkedProgress }[];
  problems: string[];
}

/** Fetch every configured source. One failing source does not stop the other. */
export async function fetchLinked(
  sources: Sources,
  fetchImpl: typeof fetch = fetch,
  timeoutMs = 10_000,
): Promise<FetchOutcome> {
  const out: FetchOutcome = { rows: [], problems: [] };
  await Promise.all(
    LINKED_CODES.map(async (code) => {
      const url = sources[code];
      if (!url) return;
      try {
        const res = await fetchImpl(url, {
          headers: { accept: "application/json" },
          redirect: "manual", // Workers do not support "error"; a redirect then fails the ok check below
          signal: AbortSignal.timeout(timeoutMs),
        });
        if (!res.ok) {
          out.problems.push(`${code} progress (HTTP ${res.status})`);
          return;
        }
        const data = parseLinkedProgress(await res.json());
        if (!data) {
          out.problems.push(`${code} progress (bad data)`);
          return;
        }
        out.rows.push({ exam_code: code, data });
      } catch {
        out.problems.push(`${code} progress (unreachable)`);
      }
    }),
  );
  out.rows.sort((a, b) => LINKED_CODES.indexOf(a.exam_code) - LINKED_CODES.indexOf(b.exam_code));
  out.problems.sort();
  return out;
}

/** Average score, already a percentage (0 to 100, one decimal) in both apps. Shown to the whole percent. */
export function scorePercent(avg: number | null): number | null {
  if (avg == null) return null;
  return Math.round(Math.min(100, Math.max(0, avg)));
}

export function hoursMinutes(mins: number): string {
  const h = Math.floor(mins / 60),
    m = mins % 60;
  return h ? `${h}h${m ? ` ${m}m` : ""}` : `${m}m`;
}
