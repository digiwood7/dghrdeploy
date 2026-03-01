import { createClient } from "../supabase/client";
import type { AttendanceLog, AttendanceLogInsert, AttendanceLogUpdate } from "@/types/attendance";

const supabase = createClient();

export async function getAttendanceLogs(): Promise<AttendanceLog[]> {
  const { data, error } = await supabase
    .from("attendance_logs")
    .select("*")
    .order("date", { ascending: false });

  if (error) throw error;
  return data || [];
}

export async function getAttendanceLogById(id: string): Promise<AttendanceLog | null> {
  const { data, error } = await supabase
    .from("attendance_logs")
    .select("*")
    .eq("id", id)
    .single();

  if (error) throw error;
  return data;
}

export async function createAttendanceLog(log: AttendanceLogInsert): Promise<AttendanceLog> {
  const { data, error } = await supabase
    .from("attendance_logs")
    .insert(log)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateAttendanceLog(id: string, updates: AttendanceLogUpdate): Promise<AttendanceLog> {
  const { data, error } = await supabase
    .from("attendance_logs")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteAttendanceLog(id: string): Promise<void> {
  const { error } = await supabase
    .from("attendance_logs")
    .delete()
    .eq("id", id);

  if (error) throw error;
}

export async function deleteAttendanceLogs(ids: string[]): Promise<void> {
  const { error } = await supabase
    .from("attendance_logs")
    .delete()
    .in("id", ids);

  if (error) throw error;
}
