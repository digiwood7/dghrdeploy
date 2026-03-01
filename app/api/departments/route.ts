import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, getAuthUser, unauthorizedResponse, forbiddenResponse, isSuperAdmin } from "@/lib/api/auth";

// 부서 목록 조회
export async function GET() {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("departments")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ departments: data || [] });
  } catch (error) {
    console.error("부서 목록 조회 실패:", error);
    return NextResponse.json(
      { error: "부서 목록 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 부서 생성
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isSuperAdmin(user.role)) return forbiddenResponse("부서 등록 권한이 없습니다.");

    const supabase = createServiceClient();
    const body = await request.json();

    const { data, error } = await supabase
      .from("departments")
      .insert(body)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ department: data }, { status: 201 });
  } catch (error) {
    console.error("부서 생성 실패:", error);
    return NextResponse.json(
      { error: "부서 생성에 실패했습니다." },
      { status: 500 }
    );
  }
}
