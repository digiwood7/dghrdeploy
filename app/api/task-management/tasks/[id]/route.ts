import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isManagerOrAbove } from "@/lib/api/auth";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const { id } = await params;
    const body = await request.json();

    const supabase = createServiceClient();

    // 업무 조회
    const { data: task } = await supabase
      .from("tasks")
      .select("assigned_to, department_id, task_status")
      .eq("id", id)
      .single();

    if (!task) {
      return NextResponse.json({ error: "업무를 찾을 수 없습니다." }, { status: 404 });
    }

    // 권한: user는 본인 업무만, manager+는 부서 전체, super_admin은 전체
    if (user.role === "user" && task.assigned_to !== user.employeeId) {
      return forbiddenResponse("본인 업무만 수정할 수 있습니다.");
    }
    if (user.role === "manager" && user.department_id !== task.department_id) {
      return forbiddenResponse();
    }

    const updates: Record<string, unknown> = {};
    if (body.task_type !== undefined) updates.task_type = body.task_type;
    if (body.content !== undefined) updates.content = body.content;
    if (body.task_status !== undefined) updates.task_status = body.task_status;
    if (body.note !== undefined) updates.note = body.note;
    if (body.sort_order !== undefined) updates.sort_order = body.sort_order;
    if (body.assigned_to !== undefined) updates.assigned_to = body.assigned_to;

    // 완료 처리: 상태가 '완료'로 변경 + confirm_completion
    if (body.task_status === "완료" && body.confirm_completion) {
      updates.completed_at = new Date().toISOString();
    }

    const { data, error } = await supabase
      .from("tasks")
      .update(updates)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    // 완료 확인이 필요한 경우 (상태를 '완료'로 바꿨지만 confirm 안 한 경우)
    if (body.task_status === "완료" && !body.confirm_completion && task.task_status !== "완료") {
      return NextResponse.json({ task: data, requiresCompletion: true });
    }

    return NextResponse.json({ task: data });
  } catch (error) {
    console.error("업무 수정 실패:", error);
    return NextResponse.json({ error: "업무 수정에 실패했습니다." }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const { id } = await params;
    const supabase = createServiceClient();

    // 업무 조회
    const { data: task } = await supabase
      .from("tasks")
      .select("assigned_to, department_id")
      .eq("id", id)
      .single();

    if (!task) {
      return NextResponse.json({ error: "업무를 찾을 수 없습니다." }, { status: 404 });
    }

    // 권한 확인
    if (user.role === "user" && task.assigned_to !== user.employeeId) {
      return forbiddenResponse("본인 업무만 삭제할 수 있습니다.");
    }
    if (user.role === "manager" && user.department_id !== task.department_id) {
      return forbiddenResponse();
    }

    const { error } = await supabase.from("tasks").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("업무 삭제 실패:", error);
    return NextResponse.json({ error: "업무 삭제에 실패했습니다." }, { status: 500 });
  }
}
