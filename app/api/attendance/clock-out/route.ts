import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import {
  calculateWorkHours,
  calculateOvertimeHours,
} from "@/lib/utils/workHours";
import { getKSTTimeString, getKSTDate } from "@/lib/utils/timezone";
import { adjustOvertimeByAttendance } from "@/lib/utils/overtimeAdjust";
import { getAuthEmployeeId, unauthorizedResponse } from "@/lib/api/auth";

export async function POST(request: NextRequest) {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const body = await request.json();
    const { logId } = body;

    if (!logId) {
      return NextResponse.json(
        { error: "출근 기록 ID가 필요합니다." },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // 출근 기록 조회
    const { data: log, error: fetchError } = await supabase
      .from("attendance_logs")
      .select("*")
      .eq("id", logId)
      .eq("user_id", employeeId)
      .single();

    if (fetchError || !log) {
      return NextResponse.json(
        { error: "출근 기록을 찾을 수 없습니다." },
        { status: 404 }
      );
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
        { error: "근무 시간이 설정되지 않았습니다. 관리자에게 문의하세요." },
        { status: 400 }
      );
    }

    // 현재 시간 (한국 시간대 기준)
    const now = getKSTDate();
    const timeStr = getKSTTimeString();

    // 1분 이내 체크 (clock_out이 없는 경우에만)
    if (!log.clock_out) {
      const clockInTime = new Date(`${log.date}T${log.clock_in}+09:00`); // KST로 파싱
      const diffMs = now.getTime() - clockInTime.getTime();
      const diffMinutes = Math.floor(diffMs / 1000 / 60);

      if (diffMinutes < 1) {
        // 1분 이내면 출근 기록 삭제
        const { error: deleteError } = await supabase
          .from("attendance_logs")
          .delete()
          .eq("id", logId);

        if (deleteError) throw deleteError;

        return NextResponse.json({
          success: false,
          cancelled: true,
          message: "1분 이내는 출근처리가 되지 않습니다.",
        });
      }
    }

    // work_hours 계산
    const workHours = calculateWorkHours(
      log.clock_in,
      timeStr,
      employee.work_start_time,
      employee.break_start_time,
      employee.break_end_time
    );

    // overtime_hours 계산
    const overtimeHours = calculateOvertimeHours(timeStr, employee.work_end_time);

    // 퇴근 시간 및 계산된 근무시간 업데이트
    const { data: updatedLog, error: updateError } = await supabase
      .from("attendance_logs")
      .update({
        clock_out: timeStr,
        work_hours: workHours,
        overtime_hours: overtimeHours,
      })
      .eq("id", logId)
      .select()
      .single();

    if (updateError) throw updateError;

    // 승인된 연장근로가 있으면 실제 출퇴근 기반으로 자동 조정
    const todayStr = now.toISOString().split("T")[0];
    const { data: approvedOvertime } = await supabase
      .from("overtime_requests")
      .select("id, start_time, end_time")
      .eq("user_id", employeeId)
      .eq("date", todayStr)
      .eq("status", "승인")
      .single();

    if (approvedOvertime) {
      const adjusted = adjustOvertimeByAttendance({
        overtimeStartTime: approvedOvertime.start_time.substring(0, 5),
        overtimeEndTime: approvedOvertime.end_time.substring(0, 5),
        clockIn: log.clock_in,
        clockOut: timeStr,
        breakStartTime: employee.break_start_time,
        breakEndTime: employee.break_end_time,
      });

      await supabase
        .from("overtime_requests")
        .update({
          start_time: adjusted.startTime,
          end_time: adjusted.endTime,
          hours: adjusted.hours,
        })
        .eq("id", approvedOvertime.id);
    }

    return NextResponse.json({
      success: true,
      log: {
        id: updatedLog.id,
        clock_out: updatedLog.clock_out,
        work_hours: updatedLog.work_hours,
        overtime_hours: updatedLog.overtime_hours,
      },
      message: log.clock_out
        ? "지금 시간으로 퇴근 시간이 수정되었습니다."
        : undefined,
    });
  } catch (error) {
    console.error("퇴근 처리 실패:", error);
    return NextResponse.json(
      { error: "퇴근 처리에 실패했습니다." },
      { status: 500 }
    );
  }
}
