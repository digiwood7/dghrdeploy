import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { adjustOvertimeByAttendance } from "@/lib/utils/overtimeAdjust";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isSuperAdmin } from "@/lib/api/auth";

// 연장근로 신청 수정
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const currentUser = await getAuthUser();
    if (!currentUser) return unauthorizedResponse();

    const supabase = createServiceClient();
    const body = await request.json();

    // 기존 신청 조회
    const { data: existing } = await supabase
      .from("overtime_requests")
      .select("user_id, status")
      .eq("id", id)
      .single();

    if (!existing) {
      return NextResponse.json(
        { error: "연장근로 신청을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    // 승인/반려 처리인 경우 (status를 '승인' 또는 '반려'로 변경)
    const isApprovalAction = body.status && (body.status === "승인" || body.status === "반려") && body.status !== existing.status;

    if (isApprovalAction) {
      // 신청자 정보 조회
      const { data: requestUser } = await supabase
        .from("employees")
        .select("role, department_id")
        .eq("id", existing.user_id)
        .single();

      // 권한 체크
      if (isSuperAdmin(currentUser.role)) {
        // 총괄책임자는 모든 신청 승인/반려 가능
      } else if (currentUser.role === "manager") {
        // 관리자는 같은 부서의 사용자 신청만 승인/반려 가능
        if (requestUser?.role === "manager" || requestUser?.role === "super_admin") {
          return NextResponse.json(
            { error: "관리자의 신청은 총괄책임자만 승인/반려할 수 있습니다." },
            { status: 403 }
          );
        }
        if (requestUser?.department_id !== currentUser.department_id) {
          return NextResponse.json(
            { error: "같은 부서의 신청만 승인/반려할 수 있습니다." },
            { status: 403 }
          );
        }
      } else {
        return forbiddenResponse("승인/반려 권한이 없습니다.");
      }
    } else {
      // 일반 수정인 경우 (본인이 신청 내용 수정 또는 반려된 건 재신청)
      if (existing.user_id !== currentUser.employeeId && !isSuperAdmin(currentUser.role)) {
        return forbiddenResponse("본인의 연장근로 신청만 수정할 수 있습니다.");
      }

      // 승인요청 또는 반려 상태인 경우만 수정 가능 (반려된 건 재신청 가능)
      if (existing.status !== "승인요청" && existing.status !== "반려") {
        return NextResponse.json(
          { error: "승인요청 또는 반려 상태의 신청만 수정할 수 있습니다." },
          { status: 400 }
        );
      }
    }

    const { data, error } = await supabase
      .from("overtime_requests")
      .update(body)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    // 승인 처리 시, 해당일 출퇴근 기록이 있으면 자동 조정
    if (isApprovalAction && body.status === "승인" && data) {
      const { data: attendance } = await supabase
        .from("attendance_logs")
        .select("clock_in, clock_out")
        .eq("user_id", existing.user_id)
        .eq("date", data.date)
        .not("clock_out", "is", null)
        .single();

      if (attendance) {
        const { data: emp } = await supabase
          .from("employees")
          .select("break_start_time, break_end_time")
          .eq("id", existing.user_id)
          .single();

        if (emp?.break_start_time && emp?.break_end_time) {
          const adjusted = adjustOvertimeByAttendance({
            overtimeStartTime: data.start_time.substring(0, 5),
            overtimeEndTime: data.end_time.substring(0, 5),
            clockIn: attendance.clock_in,
            clockOut: attendance.clock_out,
            breakStartTime: emp.break_start_time,
            breakEndTime: emp.break_end_time,
          });

          const { data: updatedOt } = await supabase
            .from("overtime_requests")
            .update({
              start_time: adjusted.startTime,
              end_time: adjusted.endTime,
              hours: adjusted.hours,
            })
            .eq("id", id)
            .select()
            .single();

          if (updatedOt) {
            return NextResponse.json({ overtimeRequest: updatedOt });
          }
        }
      }
    }

    return NextResponse.json({ overtimeRequest: data });
  } catch (error) {
    console.error("연장근로 신청 수정 실패:", error);
    return NextResponse.json(
      { error: "연장근로 신청 수정에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 연장근로 신청 삭제
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const supabase = createServiceClient();

    // 기존 신청 조회
    const { data: existing } = await supabase
      .from("overtime_requests")
      .select("user_id")
      .eq("id", id)
      .single();

    if (!existing) {
      return NextResponse.json(
        { error: "연장근로 신청을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    if (existing.user_id !== user.employeeId && !isSuperAdmin(user.role)) {
      return forbiddenResponse("삭제 권한이 없습니다.");
    }

    const { error } = await supabase
      .from("overtime_requests")
      .delete()
      .eq("id", id);

    if (error) throw error;

    return NextResponse.json({ message: "연장근로 신청이 삭제되었습니다." });
  } catch (error) {
    console.error("연장근로 신청 삭제 실패:", error);
    return NextResponse.json(
      { error: "연장근로 신청 삭제에 실패했습니다." },
      { status: 500 }
    );
  }
}
