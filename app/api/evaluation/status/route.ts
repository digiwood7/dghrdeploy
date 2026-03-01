import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyUser } from "@/lib/auth/verify";

// 평가 상태 조회
export async function GET(request: NextRequest) {
  const user = await verifyUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const periodId = searchParams.get("period_id");
  const requestedEmployeeId = searchParams.get("employee_id");

  // 다른 사람의 상태 조회는 super_admin만 가능
  const targetEmployeeId = requestedEmployeeId || user.id;
  if (targetEmployeeId !== user.id && user.role !== "super_admin") {
    return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
  }

  if (!periodId) {
    return NextResponse.json({ error: "period_id is required" }, { status: 400 });
  }

  // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifyUser에서 확인됨)
  const supabase = createServiceClient();

  const { data, error } = await supabase
    .from("evaluation_status")
    .select("*")
    .eq("period_id", periodId)
    .eq("employee_id", targetEmployeeId)
    .single();

  if (error && error.code !== 'PGRST116') {
    console.error("평가 상태 조회 오류:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    status: data || {
      self_eval_completed: false,
      peer_eval_completed: false,
      manager_eval_completed: false,
      final_comment: null,
    },
  });
}

// 평가 상태 업데이트 (upsert)
export async function POST(request: NextRequest) {
  const user = await verifyUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const {
      period_id,
      employee_id,
      self_eval_completed,
      peer_eval_completed,
      manager_eval_completed,
      final_comment,
      manager_comment,
    } = body;

    const targetEmployeeId = employee_id || user.id;
    const isOtherEmployee = targetEmployeeId !== user.id;

    // 다른 사용자의 상태를 수정하려면 super_admin 권한 필요
    if (isOtherEmployee && user.role !== "super_admin") {
      return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
    }

    // 본인은 manager_eval_completed, manager_comment를 수정할 수 없음
    if (!isOtherEmployee && (manager_eval_completed !== undefined || manager_comment !== undefined)) {
      return NextResponse.json({ error: "관리자 평가는 총괄책임자만 수정할 수 있습니다" }, { status: 403 });
    }

    if (!period_id) {
      return NextResponse.json({ error: "period_id is required" }, { status: 400 });
    }

    // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifyUser에서 확인됨)
    const supabase = createServiceClient();

    const updateData: Record<string, unknown> = {
      period_id,
      employee_id: targetEmployeeId,
    };

    // 본인이 수정 가능한 필드
    if (self_eval_completed !== undefined) updateData.self_eval_completed = self_eval_completed;
    if (peer_eval_completed !== undefined) updateData.peer_eval_completed = peer_eval_completed;
    if (final_comment !== undefined) updateData.final_comment = final_comment;

    // super_admin만 수정 가능한 필드
    if (user.role === "super_admin") {
      if (manager_eval_completed !== undefined) updateData.manager_eval_completed = manager_eval_completed;
      if (manager_comment !== undefined) updateData.manager_comment = manager_comment;
    }

    const { data, error } = await supabase
      .from("evaluation_status")
      .upsert(updateData, {
        onConflict: "period_id,employee_id",
      })
      .select()
      .single();

    if (error) {
      console.error("평가 상태 업데이트 오류:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, status: data });
  } catch (error) {
    console.error("평가 상태 업데이트 오류:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다" }, { status: 500 });
  }
}
