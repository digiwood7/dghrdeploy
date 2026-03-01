import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getLeaveCycleYear, getLeaveCyclePeriod } from "@/lib/leave/utils";
import { getAuthUser, unauthorizedResponse } from "@/lib/api/auth";

export async function GET() {
  try {
    const currentEmployee = await getAuthUser();
    if (!currentEmployee) return unauthorizedResponse();

    const supabase = createServiceClient();

    // 직원 목록 조회 (부서 정보 및 연차 계산 기준일 포함)
    let employeeQuery = supabase
      .from("employees")
      .select(`
        id,
        name,
        position,
        department_id,
        leave_start_date,
        role,
        departments:department_id (
          name
        )
      `);

    // 총괄책임자가 아닌 경우, 자신의 부서만 필터링
    if (currentEmployee.role !== "super_admin") {
      employeeQuery = employeeQuery.eq("department_id", currentEmployee.department_id);
    }

    const { data: employees, error: employeesError } = await employeeQuery;

    if (employeesError) throw employeesError;

    // 각 직원의 연차 잔여일수 조회
    const employeeBalances = await Promise.all(
      (employees || []).map(async (employee: any) => {
        let remainingLeave = 0;

        if (!employee.leave_start_date) {
          return {
            id: employee.id,
            name: employee.name,
            position: employee.position,
            department: employee.departments?.name || "미배정",
            remainingLeave: 0,
            role: employee.role,
          };
        }

        // 현재 날짜 기준으로 연차 주기 계산
        const today = new Date();
        const cycleYear = getLeaveCycleYear(employee.leave_start_date, today);

        if (cycleYear === 0) {
          return {
            id: employee.id,
            name: employee.name,
            position: employee.position,
            department: employee.departments?.name || "미배정",
            remainingLeave: 0,
            role: employee.role,
          };
        }

        // 해당 주기의 잔여일수 조회
        const { data: balances } = await supabase
          .from("leave_balances")
          .select("total_days, used_days, cycle_year")
          .eq("employee_id", employee.id)
          .eq("cycle_year", cycleYear)
          .single();

        // 해당 주기의 휴가 사용량 계산 (leave_requests에서 직접 조회)
        const { startDate: cycleStartDate, endDate: cycleEndDate } = getLeaveCyclePeriod(
          employee.leave_start_date,
          cycleYear
        );

        const { data: leaveRequests } = await supabase
          .from("leave_requests")
          .select("days_count")
          .eq("user_id", employee.id)
          .eq("status", "승인")
          .gte("start_date", cycleStartDate.toISOString().split("T")[0])
          .lte("start_date", cycleEndDate.toISOString().split("T")[0]);

        const usedDays = (leaveRequests || []).reduce((sum: number, req: any) => sum + req.days_count, 0);

        if (balances) {
          // 1년 미만 직원 (cycle_year === 1): 현재까지 실제 발생한 연차만 계산
          if (cycleYear === 1) {
            const leaveStartDate = new Date(employee.leave_start_date);
            const actualMonthsWorked = (today.getFullYear() - leaveStartDate.getFullYear()) * 12
                                      + (today.getMonth() - leaveStartDate.getMonth());
            const actualDaysAccrued = Math.max(0, Math.min(actualMonthsWorked, 11)); // 0~11일
            remainingLeave = actualDaysAccrued - usedDays;
          } else {
            // 1년 이상 직원: total_days 사용
            remainingLeave = balances.total_days - usedDays;
          }
        }

        return {
          id: employee.id,
          name: employee.name,
          position: employee.position,
          department: employee.departments?.name || "미배정",
          remainingLeave,
          role: employee.role,
        };
      })
    );

    // 정렬: 역할(총괄책임자 > 관리자 > 사용자) 순 → 이름(가나다순)
    const roleOrder: { [key: string]: number } = { super_admin: 1, manager: 2, user: 3 };
    employeeBalances.sort((a, b) => {
      const roleCompare = (roleOrder[a.role as string] || 4) - (roleOrder[b.role as string] || 4);
      if (roleCompare !== 0) return roleCompare;
      return a.name.localeCompare(b.name, 'ko-KR');
    });

    return NextResponse.json({
      employeeBalances,
      currentUserRole: currentEmployee.role,
    });
  } catch (error) {
    console.error("직원 연차 현황 조회 실패:", error);
    return NextResponse.json(
      { error: "직원 연차 현황 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}
