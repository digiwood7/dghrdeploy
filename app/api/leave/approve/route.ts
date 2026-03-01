import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse } from "@/lib/api/auth";

export async function PATCH(request: NextRequest) {
  try {
    const currentUser = await getAuthUser();
    if (!currentUser) return unauthorizedResponse();

    const body = await request.json();
    const { leaveRequestId, action, rejectionReason } = body;

    if (!leaveRequestId || !action) {
      return NextResponse.json(
        { error: "필수 파라미터가 누락되었습니다." },
        { status: 400 }
      );
    }

    if (action !== "승인" && action !== "반려") {
      return NextResponse.json(
        { error: "잘못된 액션입니다." },
        { status: 400 }
      );
    }

    if (action === "반려" && !rejectionReason?.trim()) {
      return NextResponse.json(
        { error: "반려 사유를 입력해주세요." },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // 휴가 신청 정보 조회
    const { data: leaveRequest, error: leaveError } = await supabase
      .from("leave_requests")
      .select(`
        *,
        employees:user_id (
          role,
          department_id
        )
      `)
      .eq("id", leaveRequestId)
      .single();

    if (leaveError || !leaveRequest) {
      return NextResponse.json(
        { error: "휴가 신청을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    // 이미 처리된 건인지 확인
    if (leaveRequest.status !== "승인요청") {
      return NextResponse.json(
        { error: "이미 처리된 휴가 신청입니다." },
        { status: 400 }
      );
    }

    // 권한 체크
    // - user의 신청 → 같은 부서의 manager 또는 super_admin이 승인/반려
    // - manager의 신청 → super_admin이 승인/반려
    const requesterRole = leaveRequest.employees?.role;
    const requesterDeptId = leaveRequest.employees?.department_id;

    let hasPermission = false;

    if (currentUser.role === "super_admin") {
      // 총괄책임자는 모든 신청 처리 가능
      hasPermission = true;
    } else if (currentUser.role === "manager") {
      // 관리자는 같은 부서의 user 신청만 처리 가능
      if (requesterRole === "user" && requesterDeptId === currentUser.department_id) {
        hasPermission = true;
      }
    }

    if (!hasPermission) {
      return forbiddenResponse("승인/반려 권한이 없습니다.");
    }

    // 상태 업데이트
    const updateData: { status: string; rejection_reason?: string | null } = {
      status: action,
    };

    if (action === "반려") {
      updateData.rejection_reason = rejectionReason.trim();
    } else {
      updateData.rejection_reason = null;
    }

    const { data: updatedRequest, error: updateError } = await supabase
      .from("leave_requests")
      .update(updateData)
      .eq("id", leaveRequestId)
      .select()
      .single();

    if (updateError) {
      throw updateError;
    }

    return NextResponse.json({
      success: true,
      leaveRequest: updatedRequest,
      message: action === "승인" ? "승인되었습니다." : "반려되었습니다.",
    });
  } catch (error) {
    console.error("휴가 승인/반려 실패:", error);
    return NextResponse.json(
      { error: "휴가 승인/반려에 실패했습니다." },
      { status: 500 }
    );
  }
}
