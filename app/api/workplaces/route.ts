import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, getAuthUser, unauthorizedResponse, forbiddenResponse, isSuperAdmin } from "@/lib/api/auth";

// 작업장 목록 조회
export async function GET() {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("work_places")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ workplaces: data || [] });
  } catch (error) {
    console.error("작업장 목록 조회 실패:", error);
    return NextResponse.json(
      { error: "작업장 목록 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 작업장 생성
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isSuperAdmin(user.role)) return forbiddenResponse("작업장 등록 권한이 없습니다.");

    const supabase = createServiceClient();
    const body = await request.json();

    const { data, error } = await supabase
      .from("work_places")
      .insert(body)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ workplace: data }, { status: 201 });
  } catch (error) {
    console.error("작업장 생성 실패:", error);
    return NextResponse.json(
      { error: "작업장 생성에 실패했습니다." },
      { status: 500 }
    );
  }
}
