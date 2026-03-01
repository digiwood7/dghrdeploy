import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getKSTDateString } from "@/lib/utils/timezone";

export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const type = searchParams.get("type"); // present, late, absent, onLeave

    if (!type || !["present", "late", "absent", "onLeave"].includes(type)) {
      return NextResponse.json(
        { error: "유효하지 않은 타입입니다." },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();
    const dateStr = getKSTDateString();

    // 1. 전체 직원 목록 조회
    const { data: allEmployees } = await supabase
      .from("employees")
      .select("id, name, position, department_id");

    // 2. 부서 정보 조회
    const { data: departments } = await supabase
      .from("departments")
      .select("id, name");

    const deptMap = new Map(
      departments?.map((d) => [d.id, d.name]) || []
    );

    // 3. 오늘 출근 기록 조회 (statistics API와 동일)
    const { data: attendanceLogs } = await supabase
      .from("attendance_logs")
      .select("user_id, status, clock_in, clock_out")
      .eq("date", dateStr);

    // 4. 오늘 승인된 휴가 조회 (연차/반차/병가, 상태가 '승인'인 것만)
    const { data: approvedLeaves } = await supabase
      .from("leave_requests")
      .select("user_id, type")
      .eq("status", "승인")
      .lte("start_date", dateStr)
      .gte("end_date", dateStr);

    // 직원 ID -> 직원 정보 맵
    const empMap = new Map(
      allEmployees?.map((e) => [e.id, e]) || []
    );

    // 출근한 직원 ID Set
    const attendedIds = new Set(
      attendanceLogs?.map((log) => log.user_id) || []
    );

    // 휴가 직원 ID Set
    const onLeaveIds = new Set(
      approvedLeaves?.map((req) => req.user_id) || []
    );

    let employees: Array<{
      id: string;
      name: string;
      department: string;
      position: string;
      clock_in?: string;
      clock_out?: string;
      status?: string;
    }> = [];

    if (type === "present") {
      // 정상 출근 직원
      const presentLogs = attendanceLogs?.filter((log) => log.status === "정상") || [];
      employees = presentLogs.map((log) => {
        const emp = empMap.get(log.user_id);
        return {
          id: emp?.id || log.user_id,
          name: emp?.name || "-",
          department: deptMap.get(emp?.department_id) || "-",
          position: emp?.position || "-",
          clock_in: log.clock_in,
          clock_out: log.clock_out,
          status: log.status,
        };
      });
    } else if (type === "late") {
      // 지각 직원
      const lateLogs = attendanceLogs?.filter((log) => log.status === "지각") || [];
      employees = lateLogs.map((log) => {
        const emp = empMap.get(log.user_id);
        return {
          id: emp?.id || log.user_id,
          name: emp?.name || "-",
          department: deptMap.get(emp?.department_id) || "-",
          position: emp?.position || "-",
          clock_in: log.clock_in,
          clock_out: log.clock_out,
          status: log.status,
        };
      });
    } else if (type === "onLeave") {
      // 휴가 직원
      employees = (approvedLeaves || []).map((req) => {
        const emp = empMap.get(req.user_id);
        return {
          id: emp?.id || req.user_id,
          name: emp?.name || "-",
          department: deptMap.get(emp?.department_id) || "-",
          position: emp?.position || "-",
          status: req.type,
        };
      });
    } else if (type === "absent") {
      // 미출근 직원 = 전체 - 출근 - 휴가
      employees = (allEmployees || [])
        .filter((emp) => !attendedIds.has(emp.id) && !onLeaveIds.has(emp.id))
        .map((emp) => ({
          id: emp.id,
          name: emp.name,
          department: deptMap.get(emp.department_id) || "-",
          position: emp.position || "-",
        }));
    }

    return NextResponse.json({ employees });
  } catch (error) {
    console.error("근무 현황 상세 조회 실패:", error);
    return NextResponse.json(
      { error: "근무 현황 상세 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}
