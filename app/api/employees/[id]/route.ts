import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { hashPassword } from "@/lib/auth/password";
import { getAuthEmployeeId, getAuthUser, unauthorizedResponse, forbiddenResponse, isSuperAdmin } from "@/lib/api/auth";

// 직원 상세 조회
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("employees")
      .select("*")
      .eq("id", id)
      .single();

    if (error) throw error;

    return NextResponse.json({ employee: data });
  } catch (error) {
    console.error("직원 조회 실패:", error);
    return NextResponse.json(
      { error: "직원 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 직원 수정
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    // 권한 검증: super_admin은 모든 직원 수정, 나머지는 자신만
    if (!isSuperAdmin(user.role) && user.employeeId !== id) {
      return forbiddenResponse("자신의 정보만 수정할 수 있습니다.");
    }

    const supabase = createServiceClient();
    const body = await request.json();

    // 비밀번호가 있으면 해싱 (비밀번호 변경 시)
    if (body.password) {
      body.password = await hashPassword(body.password);
    }

    const { data, error } = await supabase
      .from("employees")
      .update(body)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ employee: data });
  } catch (error) {
    console.error("직원 수정 실패:", error);
    return NextResponse.json(
      { error: "직원 수정에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 직원 삭제
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isSuperAdmin(user.role)) return forbiddenResponse("직원 삭제 권한이 없습니다.");

    const supabase = createServiceClient();

    const { error } = await supabase
      .from("employees")
      .delete()
      .eq("id", id);

    if (error) throw error;

    return NextResponse.json({ message: "직원이 삭제되었습니다." });
  } catch (error) {
    console.error("직원 삭제 실패:", error);
    return NextResponse.json(
      { error: "직원 삭제에 실패했습니다." },
      { status: 500 }
    );
  }
}
