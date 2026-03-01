import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse } from "@/lib/api/auth";

// 특정 날짜의 출퇴근 기록 조회
export async function GET(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const userId = searchParams.get("user_id");
    const date = searchParams.get("date");

    if (!userId || !date) {
      return NextResponse.json(
        { error: "user_id와 date 파라미터가 필요합니다." },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // 권한 체크: 본인이거나 관리자/총괄책임자만 조회 가능
    if (userId !== user.employeeId && user.role === "user") {
      return forbiddenResponse("조회 권한이 없습니다.");
    }

    // 해당 날짜의 출퇴근 기록 조회
    const { data: log, error } = await supabase
      .from("attendance_logs")
      .select("*")
      .eq("user_id", userId)
      .eq("date", date)
      .single();

    if (error && error.code !== "PGRST116") {
      // PGRST116: 결과 없음 (정상)
      throw error;
    }

    return NextResponse.json({
      log: log || null,
    });
  } catch (error) {
    console.error("출퇴근 기록 조회 실패:", error);
    return NextResponse.json(
      { error: "출퇴근 기록 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}
