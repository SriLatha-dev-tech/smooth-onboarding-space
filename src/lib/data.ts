import { queryOptions } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import type { Tables } from "@/integrations/supabase/types";

export type PaintColor = Tables<"colors">;
export type Pattern = Tables<"patterns">;
export type Project = Tables<"projects">;

export const colorsQuery = queryOptions({
  queryKey: ["colors"],
  queryFn: async () => {
    const { data, error } = await supabase.from("colors").select("*").order("name");
    if (error) throw error;
    return data;
  },
});

export const patternsQuery = queryOptions({
  queryKey: ["patterns"],
  queryFn: async () => {
    const { data, error } = await supabase.from("patterns").select("*").order("name");
    if (error) throw error;
    return data;
  },
});

export const settingsQuery = queryOptions({
  queryKey: ["settings"],
  queryFn: async () => {
    const { data, error } = await supabase.from("settings").select("*");
    if (error) throw error;
    return Object.fromEntries(data.map((s) => [s.key, s.value])) as Record<string, string>;
  },
});

export const projectsQuery = queryOptions({
  queryKey: ["projects"],
  queryFn: async () => {
    const { data, error } = await supabase
      .from("projects")
      .select("id,name,result_image,original_image,updated_at,created_at,regions")
      .order("updated_at", { ascending: false });
    if (error) throw error;
    return data;
  },
});
