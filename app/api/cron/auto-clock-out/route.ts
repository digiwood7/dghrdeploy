import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { calculateWorkHours } from "@/lib/utils/workHours";
import { getKSTDateString } from "@/lib/utils/timezone";

// Vercel Cron에서 호출하는 자동 퇴근 처리 API
// 모든 직원의 미처리 출근 기록을 처리합니다.
// 한국 시간 자정(00:00 KST = 15:00 UTC)에 실행됩니다.

export async function GET(request: NextRequest) {
  try {
    // Vercel Cron 인증 확인
    const authHeader = request.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
      console.error("Cron 인증 실패: 잘못된 토큰");
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const supabase = createServiceClient();

    // 오늘 날짜 (한국 시간대 기준)
    const todayStr = getKSTDateString();

    console.log(`🕐 자동 퇴근 Cron Job 시작 - 오늘: ${todayStr}`);

    // 오늘 이전의 모든 미처리 출근 기록 조회 (모든 직원)
    const { data: logs, error: fetchError } = await supabase
      .from("attendance_logs")
      .select(
        `
        *,
        employees:user_id (
          id,
          work_start_time,
          work_end_time,
          break_start_time,
          break_end_time
        )
      `
      )
      .lt("date", todayStr) // 오늘 이전의 모든 기록
      .is("clock_out", null)
      .order("date", { ascending: true });

    if (fetchError) {
      console.error("출근 기록 조회 실패:", fetchError);
      throw fetchError;
    }

    if (!logs || logs.length === 0) {
      console.log("✅ 자동 퇴근 처리할 기록이 없습니다.");
      return NextResponse.json({
        success: true,
        message: "자동 퇴근 처리할 기록이 없습니다.",
        processedCount: 0,
      });
    }

    console.log(`📋 처리할 미처리 기록: ${logs.length}건`);

    // 모든 미처리 기록을 순차적으로 처리
    const processedLogs = [];
    const errors = [];

    for (const log of logs) {
      try {
        const employee = log.employees;

        // 직원 근무시간 설정이 없는 경우 기본값 사용
        const workEndTime = employee?.work_end_time || "18:00:00";
        const workStartTime = employee?.work_start_time || "09:00:00";
        const breakStartTime = employee?.break_start_time || "12:00:00";
        const breakEndTime = employee?.break_end_time || "13:00:00";

        // work_hours 계산
        const workHours = calculateWorkHours(
          log.clock_in,
          workEndTime,
          workStartTime,
          breakStartTime,
          breakEndTime
        );

        // overtime_hours는 work_end_time 기준이므로 0
        const overtimeHours = 0;

        // 자동 퇴근 처리
        const { data: updatedLog, error: updateError } = await supabase
          .from("attendance_logs")
          .update({
            clock_out: workEndTime,
            work_hours: workHours,
            overtime_hours: overtimeHours,
          })
          .eq("id", log.id)
          .select()
          .single();

        if (updateError) {
          errors.push({
            logId: log.id,
            date: log.date,
            userId: log.user_id,
            error: updateError.message,
          });
        } else if (updatedLog) {
          processedLogs.push({
            id: updatedLog.id,
            date: updatedLog.date,
            userId: log.user_id,
            clock_out: updatedLog.clock_out,
            work_hours: updatedLog.work_hours,
          });
        }
      } catch (err) {
        errors.push({
          logId: log.id,
          date: log.date,
          userId: log.user_id,
          error: err instanceof Error ? err.message : "Unknown error",
        });
      }
    }

    console.log(`✅ 자동 퇴근 처리 완료: ${processedLogs.length}건 성공`);
    if (errors.length > 0) {
      console.error(`❌ 처리 실패: ${errors.length}건`, errors);
    }

    return NextResponse.json({
      success: true,
      processedCount: processedLogs.length,
      errorCount: errors.length,
      logs: processedLogs,
      errors: errors.length > 0 ? errors : undefined,
    });
  } catch (error) {
    console.error("자동 퇴근 Cron Job 실패:", error);
    return NextResponse.json(
      { error: "자동 퇴근 처리에 실패했습니다." },
      { status: 500 }
    );
  }
}