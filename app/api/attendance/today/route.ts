import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getKSTDateString } from "@/lib/utils/timezone";
import { getAuthEmployeeId } from "@/lib/api/auth";

export async function GET() {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) {
      return NextResponse.json({ hasRecord: false, log: null });
    }

    const supabase = createServiceClient();

    // 오늘 날짜 (한국 시간대 기준)
    const dateStr = getKSTDateString();

    // 오늘 출퇴근 기록 조회
    const { data, error } = await supabase
      .from("attendance_logs")
      .select("*")
      .eq("user_id", employeeId)
      .eq("date", dateStr)
      .single();

    if (error || !data) {
      return NextResponse.json({
        hasRecord: false,
        log: null,
        debug: {
          serverDate: dateStr,
          serverTime: `${dateStr} (KST)`,
        },
      });
    }

    return NextResponse.json({
      hasRecord: true,
      log: {
        id: data.id,
        clock_in: data.clock_in,
        clock_out: data.clock_out,
      },
      debug: {
        serverDate: dateStr,
        serverTime: `${dateStr} (KST)`,
      },
    });
  } catch (error) {
    console.error("출퇴근 상태 조회 실패:", error);
    return NextResponse.json({ hasRecord: false, log: null });
  }
}
