import { createClient } from "@/lib/supabase/client";
import type { Workplace, WorkplaceInsert, WorkplaceUpdate } from "@/types/workplace";

const supabase = createClient();

// 모든 작업장 조회
export async function getWorkplaces(): Promise<Workplace[]> {
  const { data, error } = await supabase
    .from("work_places")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Error fetching workplaces:", error);
    throw error;
  }

  return data || [];
}

// 특정 작업장 조회
export async function getWorkplace(id: string): Promise<Workplace | null> {
  const { data, error } = await supabase
    .from("work_places")
    .select("*")
    .eq("id", id)
    .single();

  if (error) {
    console.error("Error fetching workplace:", error);
    throw error;
  }

  return data;
}

// 작업장 추가
export async function createWorkplace(
  workplace: WorkplaceInsert
): Promise<Workplace> {
  const { data, error } = await supabase
    .from("work_places")
    .insert([workplace])
    .select()
    .single();

  if (error) {
    console.error("Error creating workplace:", error);
    throw error;
  }

  return data;
}

// 작업장 수정
export async function updateWorkplace(
  id: string,
  workplace: WorkplaceUpdate
): Promise<Workplace> {
  const { data, error } = await supabase
    .from("work_places")
    .update(workplace)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    console.error("Error updating workplace:", error);
    throw error;
  }

  return data;
}

// 작업장 삭제
export async function deleteWorkplace(id: string): Promise<void> {
  const { error } = await supabase.from("work_places").delete().eq("id", id);

  if (error) {
    console.error("Error deleting workplace:", error);
    throw error;
  }
}

// 여러 작업장 일괄 삭제
export async function deleteWorkplaces(ids: string[]): Promise<void> {
  const { error } = await supabase.from("work_places").delete().in("id", ids);

  if (error) {
    console.error("Error deleting workplaces:", error);
    throw error;
  }
}
