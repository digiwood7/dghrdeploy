import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, getAuthUser, unauthorizedResponse, forbiddenResponse, isManagerOrAbove } from "@/lib/api/auth";

// 출퇴근 기록 목록 조회
export async function GET() {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("attendance_logs")
      .select("*")
      .order("date", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ attendanceLogs: data || [] });
  } catch (error) {
    console.error("출퇴근 기록 목록 조회 실패:", error);
    return NextResponse.json(
      { error: "출퇴근 기록 목록 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 출퇴근 기록 생성
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isManagerOrAbove(user.role)) return forbiddenResponse("출퇴근 기록 생성 권한이 없습니다.");

    const supabase = createServiceClient();
    const body = await request.json();

    const { data, error } = await supabase
      .from("attendance_logs")
      .insert(body)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ attendanceLog: data }, { status: 201 });
  } catch (error) {
    console.error("출퇴근 기록 생성 실패:", error);
    return NextResponse.json(
      { error: "출퇴근 기록 생성에 실패했습니다." },
      { status: 500 }
    );
  }
}
