import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getKSTDateString } from "@/lib/utils/timezone";

export async function GET() {
  try {
    const supabase = createServiceClient();

    // 오늘 날짜 (한국 시간대 기준)
    const dateStr = getKSTDateString();

    // 전체 직원 수 조회
    const { count: totalEmployees } = await supabase
      .from("employees")
      .select("*", { count: "exact", head: true });

    // 오늘 출근 기록 조회 (출근: clock_in이 있는 경우)
    const { data: attendanceLogs } = await supabase
      .from("attendance_logs")
      .select("status, clock_in")
      .eq("date", dateStr);

    // 오늘 승인된 휴가 조회 (연차/반차/병가, 상태가 '승인'인 것만)
    const { data: approvedLeaves } = await supabase
      .from("leave_requests")
      .select("user_id")
      .eq("status", "승인")
      .lte("start_date", dateStr)
      .gte("end_date", dateStr);

    // 통계 계산
    const present = attendanceLogs?.filter((log) => log.status === "정상").length || 0;
    const late = attendanceLogs?.filter((log) => log.status === "지각").length || 0;
    const onLeave = approvedLeaves?.length || 0;

    // 미출근 = 전체 직원 - 출근(정상+지각) - 휴가
    const totalPresent = present + late;
    const absent = (totalEmployees || 0) - totalPresent - onLeave;

    return NextResponse.json({
      totalEmployees: totalEmployees || 0,
      todayAttendance: {
        present,
        late,
        absent: absent > 0 ? absent : 0, // 음수 방지
        onLeave,
      },
    });
  } catch (error) {
    console.error("출퇴근 통계 조회 실패:", error);
    return NextResponse.json(
      { error: "출퇴근 통계 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}
