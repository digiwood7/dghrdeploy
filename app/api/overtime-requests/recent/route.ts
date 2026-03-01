import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse } from "@/lib/api/auth";

export async function GET() {
  try {
    const currentUser = await getAuthUser();
    if (!currentUser) return unauthorizedResponse();

    const supabase = createServiceClient();

    // 역할에 따른 연장근로 신청 조회
    let query = supabase
      .from("overtime_requests")
      .select(`
        id,
        user_id,
        date,
        start_time,
        end_time,
        hours,
        reason,
        status,
        employees!overtime_requests_user_id_fkey (
          name,
          role,
          department_id
        )
      `)
      .order("created_at", { ascending: false })
      .limit(10);

    if (currentUser.role === "user") {
      // 일반 사용자는 본인 신청만
      query = query.eq("user_id", currentUser.employeeId);
    } else if (currentUser.role === "manager") {
      // 관리자는 같은 부서 직원의 신청
      const { data: deptEmployees } = await supabase
        .from("employees")
        .select("id")
        .eq("department_id", currentUser.department_id);

      const deptEmployeeIds = deptEmployees?.map((e) => e.id) || [];
      if (deptEmployeeIds.length > 0) {
        query = query.in("user_id", deptEmployeeIds);
      }
    }
    // 총괄책임자는 모든 신청 조회 가능 (필터 없음)

    const { data: requests, error } = await query;

    if (error) throw error;

    // 데이터 포맷팅
    const recentOvertimeRequests = (requests || []).map((request) => {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      const employeeData = request.employees as any;
      const employee = Array.isArray(employeeData) ? employeeData[0] : employeeData;

      return {
        id: request.id,
        user_id: request.user_id,
        name: employee?.name || "알 수 없음",
        date: request.date,
        start_time: request.start_time,
        end_time: request.end_time,
        hours: request.hours,
        reason: request.reason,
        status: request.status,
        requester_role: employee?.role || "user",
        requester_department_id: employee?.department_id || "",
      };
    });

    return NextResponse.json({
      recentOvertimeRequests,
    });
  } catch (error) {
    console.error("연장근로 신청 조회 실패:", error);
    return NextResponse.json(
      { error: "연장근로 신청 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}
