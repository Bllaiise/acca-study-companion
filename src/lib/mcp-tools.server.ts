// The ACCA Companion's tools for Claude. Every call runs for the owner who connected. Reads use the service role
// filtered to that user; logging a session goes through a database function that runs as the user.
import { ToolError, dateArg, numArg, str, type Tool } from "./mcp";
import {
  STATUS_LABELS,
  TOTAL_REQUIRED,
  nextBooked,
  parseISODate,
  progressByLevel,
  sessionLabel,
  totalProgress,
  type ExamStatus,
} from "./acca";
import { summariseSessions } from "./study-summary";
import { scorePercent } from "./linked-progress";

type Admin = (typeof import("@/integrations/supabase/client.server"))["supabaseAdmin"];
export interface Ctx {
  admin: Admin;
  tokenId: string;
  userId: string;
  today: string;
}

export const ACCA_INFO = {
  name: "acca-study-companion",
  version: "1.0.0",
  instructions:
    "Blaise's ACCA qualification tracker: exam statuses, sessions and scores, study hours logged, linked progress from the ATX and AA study apps, and the next booked exam. Dates are UK dates (YYYY-MM-DD). log_study_session adds a study session.",
};

const NO_ARGS = { type: "object", properties: {}, additionalProperties: false };

async function examsFor(admin: Admin, userId: string) {
  const { data, error } = await admin
    .from("exams")
    .select("*")
    .eq("user_id", userId)
    .order("sort_order");
  if (error) throw new Error(error.message);
  return data ?? [];
}

async function sessionsFor(admin: Admin, userId: string) {
  const rows: {
    exam_id: string;
    studied_on: string;
    minutes: number;
    topic: string | null;
    note: string | null;
  }[] = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await admin
      .from("study_sessions")
      .select("exam_id,studied_on,minutes,topic,note")
      .eq("user_id", userId)
      .order("studied_on")
      .range(from, from + 999);
    if (error) throw new Error(error.message);
    rows.push(...(data ?? []));
    if ((data ?? []).length < 1000) break;
  }
  return rows;
}

const label = (s: string) => STATUS_LABELS[s as ExamStatus] ?? s;

export const accaTools: Tool<Ctx>[] = [
  {
    name: "exams",
    title: "Exams",
    readOnly: true,
    inputSchema: NO_ARGS,
    description:
      "Every ACCA exam with level, status, exam session, exact exam date if set, score (pass mark 50), target study hours and hours logged; plus progress (papers passed or exempt out of 13 required).",
    run: async (_a, { admin, userId }) => {
      const [exams, sessions] = await Promise.all([
        examsFor(admin, userId),
        sessionsFor(admin, userId),
      ]);
      return {
        progress: {
          passed_or_exempt: totalProgress(exams),
          required: TOTAL_REQUIRED,
          by_level: progressByLevel(exams).map((l) => ({
            level: l.label,
            done: l.done,
            required: l.required,
          })),
        },
        exams: exams.map((e) => ({
          code: e.code,
          name: e.name,
          level: e.level,
          status: label(e.status),
          session: sessionLabel(e) || null,
          exam_date: e.exam_date,
          score: e.score,
          target_hours: e.target_hours,
          hours_logged:
            Math.round(
              (sessions.filter((s) => s.exam_id === e.id).reduce((n, s) => n + s.minutes, 0) / 60) *
                10,
            ) / 10,
          notes: e.notes,
        })),
      };
    },
  },
  {
    name: "sessions_summary",
    title: "Study sessions summary",
    readOnly: true,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      properties: {
        exam: { type: "string", description: "Exam code, e.g. TX. Omit for all exams." },
        days: {
          type: "number",
          description: "Period length in days, ending today. Default 30, max 366.",
        },
      },
    },
    description:
      "Study hours logged: totals for a recent period (default the last 30 days), hours in the last 7 days, per-exam hours against target, and the most recent sessions (up to 20).",
    run: async (a, { admin, userId, today }) => {
      const days = Math.round(numArg(a, "days") ?? 30);
      if (days < 1 || days > 366) throw new ToolError("days must be between 1 and 366");
      const code = str(a, "exam")?.toUpperCase();
      const [exams, sessions] = await Promise.all([
        examsFor(admin, userId),
        sessionsFor(admin, userId),
      ]);
      const one = code ? exams.find((e) => e.code === code) : undefined;
      if (code && !one)
        throw new ToolError(`Unknown exam ${code}. Codes: ${exams.map((e) => e.code).join(", ")}`);
      return summariseSessions(sessions, exams, today, days, one?.id);
    },
  },
  {
    name: "linked_progress",
    title: "ATX and AA study app progress",
    readOnly: true,
    inputSchema: NO_ARGS,
    description:
      "Progress from the separate ATX and AA study apps, as last fetched: chapters complete, lessons read, flashcards reviewed in the last 30 days, practice questions attempted and average score (%), minutes studied in the last 7 days.",
    run: async (_a, { admin }) => {
      const { data, error } = await admin.from("linked_progress").select("*").order("exam_code");
      if (error) throw new Error(error.message);
      return {
        apps: (data ?? []).map((r) => {
          const d = r.data as {
            chapters?: unknown;
            lessons?: unknown;
            cards?: unknown;
            questions?: { attempted?: number; avgScore?: number | null };
            minutesLast7d?: number | null;
            updatedAt?: string | null;
          };
          return {
            exam: r.exam_code,
            fetched_at: r.fetched_at,
            source_updated_at: d.updatedAt ?? null,
            chapters: d.chapters,
            lessons: d.lessons,
            cards: d.cards,
            questions: {
              attempted: d.questions?.attempted ?? 0,
              average_score_percent: scorePercent(d.questions?.avgScore ?? null),
            },
            minutes_last_7_days: d.minutesLast7d ?? null,
          };
        }),
      };
    },
  },
  {
    name: "next_exam",
    title: "Next exam",
    readOnly: true,
    inputSchema: NO_ARGS,
    description:
      "The nearest booked exam and the days left. Without an exact date the booking covers the whole session month.",
    run: async (_a, { admin, userId, today }) => {
      const exams = await examsFor(admin, userId);
      const n = nextBooked(exams, parseISODate(today));
      if (!n) return { booked: false };
      return {
        booked: true,
        code: n.exam.code,
        name: n.exam.name,
        session: sessionLabel(n.exam) || null,
        exam_date: n.exam.exam_date,
        exact_date: n.exact,
        days_left: n.days,
        ...(n.thisMonth
          ? { note: "Booked for this month without an exact date: days_left counts to month end." }
          : {}),
      };
    },
  },
  {
    name: "log_study_session",
    title: "Log a study session",
    readOnly: false,
    inputSchema: {
      type: "object",
      additionalProperties: false,
      required: ["exam", "minutes"],
      properties: {
        exam: { type: "string", description: "Exam code, e.g. ATX" },
        minutes: { type: "number", description: "Minutes studied, 1 to 1440" },
        date: { type: "string", description: "YYYY-MM-DD, default today (UK)" },
        topic: { type: "string", description: "Short topic, optional" },
        note: { type: "string", description: "Short note, optional" },
      },
    },
    description:
      "Add a study session to an exam's study log. Confirm the exam, minutes and date with Blaise before calling.",
    run: async (a, { admin, tokenId, today }) => {
      const exam = str(a, "exam", true)!;
      const minutes = numArg(a, "minutes", true)!;
      if (!Number.isInteger(minutes) || minutes < 1 || minutes > 1440)
        throw new ToolError("minutes must be a whole number from 1 to 1440");
      const date = dateArg(a, "date") ?? today;
      const topic = str(a, "topic") ?? null,
        note = str(a, "note") ?? null;
      const { data, error } = await admin.rpc("mcp_log_study_session", {
        _token_id: tokenId,
        _exam_code: exam,
        _studied_on: date,
        _minutes: minutes,
        _topic: topic,
        _note: note,
      });
      if (error) {
        if (error.message.includes("UNKNOWN_EXAM")) throw new ToolError(`Unknown exam ${exam}`);
        if (error.message.includes("BAD_DATE"))
          throw new ToolError("date must be within the last year and not in the future");
        if (error.message.includes("BAD_MINUTES"))
          throw new ToolError("minutes must be from 1 to 1440");
        if (error.message.includes("NOT_ALLOWED"))
          throw new ToolError("This connection can no longer write. Reconnect Claude.");
        throw new Error(error.message);
      }
      return { logged: true, id: data, exam: exam.toUpperCase(), date, minutes };
    },
  },
];
