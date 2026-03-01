import { createClient } from "../supabase/client";
import type { LeaveRequest, LeaveRequestInsert, LeaveRequestUpdate } from "@/types/leave";

const supabase = createClient();

export async function getLeaveRequests(): Promise<LeaveRequest[]> {
  const { data, error } = await supabase
    .from("leave_requests")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getLeaveRequestById(id: string): Promise<LeaveRequest | null> {
  const { data, error } = await supabase
    .from("leave_requests")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function createLeaveRequest(leaveRequest: LeaveRequestInsert): Promise<LeaveRequest> {
  const { data, error } = await supabase
    .from("leave_requests")
    .insert(leaveRequest)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateLeaveRequest(id: string, updates: LeaveRequestUpdate): Promise<LeaveRequest> {
  const { data, error } = await supabase
    .from("leave_requests")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteLeaveRequest(id: string): Promise<void> {
  const { error } = await supabase
    .from("leave_requests")
    .delete()
    .eq("id", id);

  if (error) throw error;
}

export async function deleteLeaveRequests(ids: string[]): Promise<void> {
  const { error } = await supabase
    .from("leave_requests")
    .delete()
    .in("id", ids);

  if (error) throw error;
}
