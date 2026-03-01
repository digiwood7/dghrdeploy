import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { calculateAttendanceStatus } from "@/lib/utils/workHours";
import { getKSTDateString, getKSTTimeString } from "@/lib/utils/timezone";
import { getAuthEmployeeId, unauthorizedResponse } from "@/lib/api/auth";

export async function POST(request: NextRequest) {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();

    // 직원 정보 조회 (근무시간 설정 및 출퇴근 위치)
    const { data: employee, error: employeeError } = await supabase
      .from("employees")
      .select("work_start_time, check_in_location_id")
      .eq("id", employeeId)
      .single();

    if (employeeError || !employee) {
      return NextResponse.json(
        { error: "직원 정보를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    if (!employee.work_start_time) {
      return NextResponse.json(
        { error: "근무 시간이 설정되지 않았습니다. 관리자에게 문의하세요." },
        { status: 400 }
      );
    }

    // 오늘 날짜 (한국 시간대 기준)
    const dateStr = getKSTDateString();

    // 현재 시간 (한국 시간대 기준, HH:MM:SS)
    const timeStr = getKSTTimeString();

    // 이미 오늘 출근 기록이 있는지 확인
    const { data: existing } = await supabase
      .from("attendance_logs")
      .select("*")
      .eq("user_id", employeeId)
      .eq("date", dateStr)
      .single();

    if (existing) {
      return NextResponse.json(
        { error: "이미 출근 처리되었습니다." },
        { status: 409 }
      );
    }

    // 출근 상태 계산 (정상/지각)
    const status = calculateAttendanceStatus(timeStr, employee.work_start_time);

    // 출근 기록 생성
    const { data, error } = await supabase
      .from("attendance_logs")
      .insert({
        user_id: employeeId,
        date: dateStr,
        clock_in: timeStr,
        clock_out: null,
        status,
        check_in_location_id: employee.check_in_location_id || null,
        work_hours: null,
        overtime_hours: null,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({
      success: true,
      log: {
        id: data.id,
        clock_in: data.clock_in,
        status: data.status,
      },
    });
  } catch (error) {
    console.error("출근 처리 실패:", error);
    return NextResponse.json(
      { error: "출근 처리에 실패했습니다." },
      { status: 500 }
    );
  }
}
