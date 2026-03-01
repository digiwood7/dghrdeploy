import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import {
  calculateWorkHours,
  calculateOvertimeHours,
} from "@/lib/utils/workHours";
import { getKSTDateString } from "@/lib/utils/timezone";
import { getAuthEmployeeId, unauthorizedResponse } from "@/lib/api/auth";

export async function POST(request: NextRequest) {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();

    // 오늘 날짜 (한국 시간대 기준)
    const todayStr = getKSTDateString();

    // 오늘 이전의 모든 미처리 출근 기록 조회 (clock_out이 null인 경우)
    // "어제"만 처리하면 하루 이상 접속하지 않았을 때 미처리 기록이 남음
    const { data: logs, error: fetchError } = await supabase
      .from("attendance_logs")
      .select("*")
      .eq("user_id", employeeId)
      .lt("date", todayStr) // 오늘 이전의 모든 기록
      .is("clock_out", null)
      .order("date", { ascending: true });

    // 처리할 기록이 없는 경우
    if (fetchError || !logs || logs.length === 0) {
      return NextResponse.json({
        success: true,
        message: "자동 퇴근 처리할 기록이 없습니다.",
      });
    }

    // 직원 정보 조회 (근무시간 설정)
    const { data: employee, error: employeeError } = await supabase
      .from("employees")
      .select("work_start_time, work_end_time, break_start_time, break_end_time")
      .eq("id", employeeId)
      .single();

    if (employeeError || !employee) {
      return NextResponse.json(
        { error: "직원 정보를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    if (
      !employee.work_start_time ||
      !employee.work_end_time ||
      !employee.break_start_time ||
      !employee.break_end_time
    ) {
      return NextResponse.json(
        { error: "근무 시간이 설정되지 않았습니다." },
        { status: 400 }
      );
    }

    // 자동 퇴근 시간은 직원의 work_end_time 사용
    const autoClockOutTime = employee.work_end_time;

    // 모든 미처리 기록을 순차적으로 처리
    const processedLogs = [];
    for (const log of logs) {
      // work_hours 계산
      const workHours = calculateWorkHours(
        log.clock_in,
        autoClockOutTime,
        employee.work_start_time,
        employee.break_start_time,
        employee.break_end_time
      );

      // overtime_hours는 work_end_time 기준이므로 0
      const overtimeHours = 0;

      // 자동 퇴근 처리
      const { data: updatedLog, error: updateError } = await supabase
        .from("attendance_logs")
        .update({
          clock_out: autoClockOutTime,
          work_hours: workHours,
          overtime_hours: overtimeHours,
        })
        .eq("id", log.id)
        .select()
        .single();

      if (!updateError && updatedLog) {
        processedLogs.push({
          id: updatedLog.id,
          date: updatedLog.date,
          clock_out: updatedLog.clock_out,
          work_hours: updatedLog.work_hours,
          overtime_hours: updatedLog.overtime_hours,
        });
      }
    }

    console.log(`✅ 자동 퇴근 처리 완료: ${processedLogs.length}건`);

    return NextResponse.json({
      success: true,
      autoClockOut: true,
      processedCount: processedLogs.length,
      logs: processedLogs,
    });
  } catch (error) {
    console.error("자동 퇴근 처리 실패:", error);
    return NextResponse.json(
      { error: "자동 퇴근 처리에 실패했습니다." },
      { status: 500 }
    );
  }
}
