import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const dateStr = searchParams.get("date") || "2026-01-18";

    const supabase = createServiceClient();

    // 특정 날짜의 출퇴근 기록 조회
    const { data, error } = await supabase
      .from("attendance_logs")
      .select(`
        id,
        date,
        clock_in,
        clock_out,
        user_id,
        employees:user_id (
          name
        )
      `)
      .eq("date", dateStr)
      .order("clock_in", { ascending: true });

    if (error) throw error;

    return NextResponse.json({
      date: dateStr,
      records: data?.map((record: any) => ({
        name: record.employees?.name || "알 수 없음",
        clock_in: record.clock_in,
        clock_out: record.clock_out,
        hasClockedIn: !!record.clock_in,
        hasClockedOut: !!record.clock_out,
      })) || [],
    });
  } catch (error) {
    console.error("출퇴근 기록 조회 실패:", error);
    return NextResponse.json(
      { error: "출퇴근 기록 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}
