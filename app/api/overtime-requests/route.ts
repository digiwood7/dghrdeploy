import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { adjustOvertimeByAttendance } from "@/lib/utils/overtimeAdjust";
import { getAuthEmployeeId, unauthorizedResponse } from "@/lib/api/auth";

// 연장근로 신청 목록 조회
export async function GET() {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("overtime_requests")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ overtimeRequests: data || [] });
  } catch (error) {
    console.error("연장근로 신청 목록 조회 실패:", error);
    return NextResponse.json(
      { error: "연장근로 신청 목록 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 연장근로 신청 생성
export async function POST(request: NextRequest) {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();
    const body = await request.json();

    const { data, error } = await supabase
      .from("overtime_requests")
      .insert(body)
      .select()
      .single();

    if (error) throw error;

    // "승인" 상태로 바로 생성된 경우, 해당일 출퇴근 기록이 있으면 자동 조정
    if (data && data.status === "승인") {
      const { data: attendance } = await supabase
        .from("attendance_logs")
        .select("clock_in, clock_out")
        .eq("user_id", data.user_id)
        .eq("date", data.date)
        .not("clock_out", "is", null)
        .single();

      if (attendance) {
        const { data: emp } = await supabase
          .from("employees")
          .select("break_start_time, break_end_time")
          .eq("id", data.user_id)
          .single();

        if (emp?.break_start_time && emp?.break_end_time) {
          const adjusted = adjustOvertimeByAttendance({
            overtimeStartTime: data.start_time.substring(0, 5),
            overtimeEndTime: data.end_time.substring(0, 5),
            clockIn: attendance.clock_in,
            clockOut: attendance.clock_out,
            breakStartTime: emp.break_start_time,
            breakEndTime: emp.break_end_time,
          });

          const { data: updatedOt } = await supabase
            .from("overtime_requests")
            .update({
              start_time: adjusted.startTime,
              end_time: adjusted.endTime,
              hours: adjusted.hours,
            })
            .eq("id", data.id)
            .select()
            .single();

          if (updatedOt) {
            return NextResponse.json({ overtimeRequest: updatedOt }, { status: 201 });
          }
        }
      }
    }

    return NextResponse.json({ overtimeRequest: data }, { status: 201 });
  } catch (error) {
    console.error("연장근로 신청 생성 실패:", error);
    return NextResponse.json(
      { error: "연장근로 신청에 실패했습니다." },
      { status: 500 }
    );
  }
}
