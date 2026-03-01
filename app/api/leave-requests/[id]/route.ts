import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, getAuthUser, unauthorizedResponse, forbiddenResponse, isSuperAdmin } from "@/lib/api/auth";

// 휴가 신청 수정
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();
    const body = await request.json();

    // 본인 신청만 수정 가능 확인
    const { data: existing } = await supabase
      .from("leave_requests")
      .select("user_id, status")
      .eq("id", id)
      .single();

    if (!existing) {
      return NextResponse.json(
        { error: "휴가 신청을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    if (existing.user_id !== employeeId) {
      return NextResponse.json(
        { error: "본인의 휴가 신청만 수정할 수 있습니다." },
        { status: 403 }
      );
    }

    if (existing.status !== "승인요청" && existing.status !== "대기") {
      return NextResponse.json(
        { error: "대기 중인 휴가 신청만 수정할 수 있습니다." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("leave_requests")
      .update(body)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ leaveRequest: data });
  } catch (error) {
    console.error("휴가 신청 수정 실패:", error);
    return NextResponse.json(
      { error: "휴가 신청 수정에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 휴가 신청 삭제
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const supabase = createServiceClient();

    // 본인 신청만 삭제 가능 확인
    const { data: existing } = await supabase
      .from("leave_requests")
      .select("user_id")
      .eq("id", id)
      .single();

    if (!existing) {
      return NextResponse.json(
        { error: "휴가 신청을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    if (existing.user_id !== user.employeeId && !isSuperAdmin(user.role)) {
      return forbiddenResponse("삭제 권한이 없습니다.");
    }

    const { error } = await supabase
      .from("leave_requests")
      .delete()
      .eq("id", id);

    if (error) throw error;

    return NextResponse.json({ message: "휴가 신청이 삭제되었습니다." });
  } catch (error) {
    console.error("휴가 신청 삭제 실패:", error);
    return NextResponse.json(
      { error: "휴가 신청 삭제에 실패했습니다." },
      { status: 500 }
    );
  }
}
