import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { hashPassword } from "@/lib/auth/password";
import { getAuthEmployeeId, getAuthUser, unauthorizedResponse, forbiddenResponse, isManagerOrAbove } from "@/lib/api/auth";

// 직원 목록 조회
export async function GET() {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("employees")
      .select("*")
      .order("created_at", { ascending: false });

    if (error) throw error;

    return NextResponse.json({ employees: data || [] });
  } catch (error) {
    console.error("직원 목록 조회 실패:", error);
    return NextResponse.json(
      { error: "직원 목록 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 직원 생성
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isManagerOrAbove(user.role)) return forbiddenResponse("직원 등록 권한이 없습니다.");

    const supabase = createServiceClient();
    const body = await request.json();

    if (body.password) {
      body.password = await hashPassword(body.password);
    }

    const { data, error } = await supabase
      .from("employees")
      .insert(body)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ employee: data }, { status: 201 });
  } catch (error) {
    console.error("직원 생성 실패:", error);
    return NextResponse.json(
      { error: "직원 생성에 실패했습니다." },
      { status: 500 }
    );
  }
}
