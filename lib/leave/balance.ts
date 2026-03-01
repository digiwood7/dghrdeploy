/**
 * 연차 차감 및 복구 로직 (연차 기준일 주기 기반)
 */

import { createClient } from "@/lib/supabase/client";
import type { LeaveBalance, LeaveBalanceInsert, LeaveBalanceUpdate } from "@/types/leave";

/**
 * 연차 잔액 조회
 *
 * @param employeeId 직원 ID
 * @param cycleYear 주기 연도
 * @returns 연차 잔액 정보 또는 null
 */
export async function getLeaveBalance(
  employeeId: string,
  cycleYear: number
): Promise<LeaveBalance | null> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("leave_balances")
    .select("*")
    .eq("employee_id", employeeId)
    .eq("cycle_year", cycleYear)
    .single();

  if (error) {
    console.error("연차 잔액 조회 실패:", error);
    return null;
  }

  return data;
}

/**
 * 연차 잔액 생성
 *
 * @param employeeId 직원 ID
 * @param cycleYear 주기 연도
 * @param totalDays 총 발생 연차
 * @returns 생성된 연차 잔액 정보
 */
export async function createLeaveBalance(
  employeeId: string,
  cycleYear: number,
  totalDays: number
): Promise<LeaveBalance | null> {
  const supabase = createClient();

  const newBalance: LeaveBalanceInsert = {
    employee_id: employeeId,
    cycle_year: cycleYear,
    total_days: totalDays,
    used_days: 0,
  };

  const { data, error } = await supabase
    .from("leave_balances")
    .insert(newBalance)
    .select()
    .single();

  if (error) {
    console.error("연차 잔액 생성 실패:", error);
    return null;
  }

  return data;
}

/**
 * 연차 잔액 업데이트
 *
 * @param employeeId 직원 ID
 * @param cycleYear 주기 연도
 * @param updates 업데이트할 필드
 * @returns 업데이트된 연차 잔액 정보
 */
export async function updateLeaveBalance(
  employeeId: string,
  cycleYear: number,
  updates: LeaveBalanceUpdate
): Promise<LeaveBalance | null> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("leave_balances")
    .update(updates)
    .eq("employee_id", employeeId)
    .eq("cycle_year", cycleYear)
    .select()
    .single();

  if (error) {
    console.error("연차 잔액 업데이트 실패:", error);
    return null;
  }

  return data;
}

/**
 * 연차 차감 (Deduct)
 * 총 발생 연차 - 사용한 연차 = 잔여 연차
 * 음수 허용 (연차 미리 당겨쓰기 가능)
 *
 * @param employeeId 직원 ID
 * @param cycleYear 주기 연도
 * @param daysToDeduct 차감할 연차 일수 (예: 1, 0.5)
 * @returns 차감 후 잔여 연차 또는 null (실패 시)
 */
export async function deductLeave(
  employeeId: string,
  cycleYear: number,
  daysToDeduct: number
): Promise<number | null> {
  // 현재 잔액 조회
  const balance = await getLeaveBalance(employeeId, cycleYear);

  if (!balance) {
    console.error("연차 잔액을 찾을 수 없습니다.");
    return null;
  }

  // 사용 연차 업데이트 (음수 허용)
  const newUsedDays = balance.used_days + daysToDeduct;
  const updatedBalance = await updateLeaveBalance(employeeId, cycleYear, {
    used_days: newUsedDays,
  });

  if (!updatedBalance) {
    return null;
  }

  // 갱신된 잔여 연차 반환 (음수 가능)
  return updatedBalance.total_days - updatedBalance.used_days;
}

/**
 * 연차 복구 (Restore)
 * 잔여 연차 + 취소된 연차 = 갱신된 잔여 연차
 * 음수 잔여연차 고려 (음수에서도 복구 가능)
 *
 * @param employeeId 직원 ID
 * @param cycleYear 주기 연도
 * @param daysToRestore 복구할 연차 일수 (예: 1, 0.5)
 * @returns 복구 후 잔여 연차 또는 null (실패 시)
 */
export async function restoreLeave(
  employeeId: string,
  cycleYear: number,
  daysToRestore: number
): Promise<number | null> {
  // 현재 잔액 조회
  const balance = await getLeaveBalance(employeeId, cycleYear);

  if (!balance) {
    console.error("연차 잔액을 찾을 수 없습니다.");
    return null;
  }

  // 사용 연차가 복구할 연차보다 적은 경우 (오버 복구 방지)
  if (balance.used_days < daysToRestore) {
    console.error(
      `복구 가능한 연차 초과: 요청(${daysToRestore}일), 사용(${balance.used_days}일)`
    );
    return null;
  }

  // 사용 연차 업데이트 (차감) - 음수 잔여연차 고려
  const newUsedDays = balance.used_days - daysToRestore;
  const updatedBalance = await updateLeaveBalance(employeeId, cycleYear, {
    used_days: newUsedDays,
  });

  if (!updatedBalance) {
    return null;
  }

  // 갱신된 잔여 연차 반환 (음수 가능)
  return updatedBalance.total_days - updatedBalance.used_days;
}

/**
 * 잔여 연차 계산 (조회만, DB 업데이트 없음)
 *
 * @param employeeId 직원 ID
 * @param cycleYear 주기 연도
 * @returns 잔여 연차 또는 null
 */
export async function getRemainingLeave(
  employeeId: string,
  cycleYear: number
): Promise<number | null> {
  const balance = await getLeaveBalance(employeeId, cycleYear);

  if (!balance) {
    return null;
  }

  return balance.total_days - balance.used_days;
}

/**
 * 직원의 모든 주기별 연차 잔액 조회
 *
 * @param employeeId 직원 ID
 * @returns 연차 잔액 배열
 */
export async function getAllLeaveBalances(
  employeeId: string
): Promise<LeaveBalance[]> {
  const supabase = createClient();

  const { data, error } = await supabase
    .from("leave_balances")
    .select("*")
    .eq("employee_id", employeeId)
    .order("cycle_year", { ascending: false });

  if (error) {
    console.error("연차 잔액 조회 실패:", error);
    return [];
  }

  return data || [];
}

/**
 * 이전 주기 잔여 연차를 기반으로 새 주기 연차 잔액 생성
 * +잔여연차는 0으로 리셋, -잔여연차는 이월
 *
 * @param employeeId 직원 ID
 * @param previousCycleYear 이전 주기 연도
 * @param newCycleYear 새 주기 연도
 * @param newTotalDays 새 주기 총 발생 연차
 * @returns 생성된 연차 잔액 정보
 */
export async function createLeaveBalanceWithCarryover(
  employeeId: string,
  previousCycleYear: number,
  newCycleYear: number,
  newTotalDays: number
): Promise<LeaveBalance | null> {
  // 이전 주기 잔액 조회
  const previousBalance = await getLeaveBalance(employeeId, previousCycleYear);

  let initialUsedDays = 0;

  if (previousBalance) {
    const previousRemaining = previousBalance.total_days - previousBalance.used_days;

    // 이전 잔여연차가 음수인 경우에만 이월 (미리 당겨쓴 경우)
    if (previousRemaining < 0) {
      // 음수 잔여를 used_days로 변환 (예: -2일 잔여 → 2일 사용한 것으로 시작)
      initialUsedDays = Math.abs(previousRemaining);
    }
    // 양수인 경우는 0으로 리셋 (초기값 0 유지)
  }

  // 새 주기 잔액 생성
  const supabase = createClient();
  const newBalance: LeaveBalanceInsert = {
    employee_id: employeeId,
    cycle_year: newCycleYear,
    total_days: newTotalDays,
    used_days: initialUsedDays,
  };

  const { data, error } = await supabase
    .from("leave_balances")
    .insert(newBalance)
    .select()
    .single();

  if (error) {
    console.error("연차 잔액 생성 실패:", error);
    return null;
  }

  return data;
}
