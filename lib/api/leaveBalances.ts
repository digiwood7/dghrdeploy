import { createClient } from "../supabase/client";
import type { LeaveBalance } from "@/types/leave";

const supabase = createClient();

/**
 * 특정 직원의 모든 연차 잔액 조회
 */
export async function getLeaveBalances(employeeId: string): Promise<LeaveBalance[]> {
  const { data, error } = await supabase
    .from("leave_balances")
    .select("*")
    .eq("employee_id", employeeId)
    .order("cycle_year", { ascending: true });

  if (error) throw error;
  return data || [];
}

/**
 * 특정 직원의 특정 주기 연차 잔액 조회
 */
export async function getLeaveBalance(
  employeeId: string,
  cycleYear: number
): Promise<LeaveBalance | null> {
  const { data, error } = await supabase
    .from("leave_balances")
    .select("*")
    .eq("employee_id", employeeId)
    .eq("cycle_year", cycleYear)
    .single();

  if (error) {
    if (error.code === "PGRST116") return null; // Not found
    throw error;
  }
  return data;
}
