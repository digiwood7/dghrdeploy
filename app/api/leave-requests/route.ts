import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, unauthorizedResponse } from "@/lib/api/auth";

// 휴가 신청 목록 조회
export async function GET() {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("leave_requests")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ leaveRequests: data || [] });
  } catch (error) {
    console.error("휴가 신청 목록 조회 실패:", error);
    return NextResponse.json(
      { error: "휴가 신청 목록 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 휴가 신청 생성
export async function POST(request: NextRequest) {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();
    const body = await request.json();

    const { data, error } = await supabase
      .from("leave_requests")
      .insert(body)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ leaveRequest: data }, { status: 201 });
  } catch (error) {
    console.error("휴가 신청 생성 실패:", error);
    return NextResponse.json(
      { error: "휴가 신청에 실패했습니다." },
      { status: 500 }
    );
  }
}
