import { createClient } from "../supabase/client";
import type { Employee, EmployeeInsert, EmployeeUpdate } from "@/types/employee";

const supabase = createClient();

export async function getEmployees(): Promise<Employee[]> {
  const { data, error } = await supabase
    .from("employees")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getEmployeeById(id: string): Promise<Employee | null> {
  const { data, error } = await supabase
    .from("employees")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function checkEmployeeNumberExists(employeeNumber: string, excludeId?: string): Promise<boolean> {
  let query = supabase
    .from("employees")
    .select("id")
    .eq("employee_number", employeeNumber);

  if (excludeId) {
    query = query.neq("id", excludeId);
  }

  const { data, error } = await query;

  if (error) throw error;
  return (data && data.length > 0) || false;
}

export async function createEmployee(employee: EmployeeInsert): Promise<Employee> {
  const { data, error } = await supabase
    .from("employees")
    .insert(employee)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateEmployee(id: string, updates: EmployeeUpdate): Promise<Employee> {
  const { data, error } = await supabase
    .from("employees")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteEmployee(id: string): Promise<void> {
  const { error } = await supabase
    .from("employees")
    .delete()
    .eq("id", id);

  if (error) throw error;
}

export async function deleteEmployees(ids: string[]): Promise<void> {
  const { error } = await supabase
    .from("employees")
    .delete()
    .in("id", ids);

  if (error) throw error;
}
