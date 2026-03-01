import type { OvertimeRequest } from "@/types/overtime";
import type { Employee } from "@/types/employee";

type FilterOptions = {
  requests: OvertimeRequest[];
  todayStr: string;
  currentTimeStr: string;
  dateStr?: string;
  period?: { startDate: string; endDate: string } | null;
  userId?: string | null;
  departmentId?: string;
  employees?: Employee[];
};

/**
 * 승인된 연장근로 중 종료 시간이 경과한 건만 필터링
 * - dateStr: 특정 날짜 매칭 (캘린더 셀용)
 * - period: 기간 범위 필터 (합계/개인 현황용)
 * - userId: 특정 사용자 필터 (개인 탭용)
 * - departmentId + employees: 부서 필터 (전직원 탭용)
 */
export function filterApprovedOvertimes({
  requests, todayStr, currentTimeStr,
  dateStr, period, userId, departmentId, employees,
}: FilterOptions): OvertimeRequest[] {
  return requests.filter((req) => {
    if (req.status !== "승인") return false;
    if (userId && req.user_id !== userId) return false;
    if (dateStr !== undefined && req.date !== dateStr) return false;
    if (period !== undefined) {
      if (!period) return false;
      if (req.date < period.startDate || req.date > period.endDate) return false;
    }
    if (departmentId && departmentId !== "all" && employees) {
      const employee = employees.find((emp) => emp.id === req.user_id);
      if (employee?.department_id !== departmentId) return false;
    }
    const endTime = req.end_time.substring(0, 5);
    if (req.date < todayStr) return true;
    if (req.date === todayStr && currentTimeStr >= endTime) return true;
    return false;
  });
}
