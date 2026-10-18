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
