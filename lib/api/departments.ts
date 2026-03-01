import { createClient } from "../supabase/client";
import type { Department, DepartmentInsert, DepartmentUpdate } from "@/types/department";

const supabase = createClient();

export async function getDepartments(): Promise<Department[]> {
  const { data, error } = await supabase
    .from("departments")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getDepartmentById(id: string): Promise<Department | null> {
  const { data, error } = await supabase
    .from("departments")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function createDepartment(department: DepartmentInsert): Promise<Department> {
  const { data, error } = await supabase
    .from("departments")
    .insert(department)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateDepartment(id: string, updates: DepartmentUpdate): Promise<Department> {
  const { data, error } = await supabase
    .from("departments")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteDepartment(id: string): Promise<void> {
  const { error } = await supabase
    .from("departments")
    .delete()
    .eq("id", id);

  if (error) throw error;
}

export async function deleteDepartments(ids: string[]): Promise<void> {
  const { error } = await supabase
    .from("departments")
    .delete()
    .in("id", ids);

  if (error) throw error;
}
