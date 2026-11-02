import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";

export const examsQuery = queryOptions({
  queryKey: ["exams"],
  queryFn: async () => {
    const { data, error } = await supabase.from("exams").select("*").order("sort_order");
    if (error) throw error;
    return data;
  },
});

export const examQuery = (id: string) =>
  queryOptions({
    queryKey: ["exam", id],
    queryFn: async () => {
      const { data, error } = await supabase.from("exams").select("*").eq("id", id).single();
      if (error) throw error;
      return data;
    },
  });

export const sessionsQuery = (examId: string) =>
  queryOptions({
    queryKey: ["sessions", examId],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("study_sessions")
        .select("*")
        .eq("exam_id", examId)
        .order("studied_on", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw error;
      return data;
    },
  });

export const linkedProgressQuery = queryOptions({
  queryKey: ["linked-progress"],
  queryFn: async () => {
    const { data, error } = await supabase.from("linked_progress").select("*").order("exam_code");
    if (error) throw error;
    return data;
  },
});

export const jobHealthQuery = queryOptions({
  queryKey: ["job-health"],
  staleTime: 10 * 60_000,
  queryFn: async () => {
    const { data, error } = await supabase
      .from("job_runs")
      .select("ran_at,ok,problems")
      .order("ran_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    if (error) throw error;
    return data;
  },
});
