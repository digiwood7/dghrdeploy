import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyUser } from "@/lib/auth/verify";

// 본인 평가 조회
export async function GET(request: NextRequest) {
  const user = await verifyUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const periodId = searchParams.get("period_id");
  const requestedEmployeeId = searchParams.get("employee_id");

  // 다른 사람의 평가 조회는 super_admin만 가능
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
    .from("self_evaluations")
    .select("*")
    .eq("period_id", periodId)
    .eq("employee_id", targetEmployeeId);

  if (error) {
    console.error("본인 평가 조회 오류:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ evaluations: data || [] });
}

// 본인 평가 저장 (upsert)
export async function POST(request: NextRequest) {
  const user = await verifyUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { period_id, employee_id, evaluations } = body;

    // employee_id가 다른 경우 manager 이상 권한 필요 (평가자 점수 입력용)
    const isManagerEval = employee_id && employee_id !== user.id;
    if (isManagerEval && user.role !== 'manager' && user.role !== 'super_admin') {
      return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
    }

    const targetEmployeeId = employee_id || user.id;

    if (!period_id || !evaluations || !Array.isArray(evaluations)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifyUser에서 확인됨)
    const supabase = createServiceClient();

    // 각 평가 항목 upsert
    const upsertData = evaluations.map((e: { item_id: string; self_score?: number; manager_score?: number }) => ({
      period_id,
      employee_id: targetEmployeeId,
      item_id: e.item_id,
      ...(isManagerEval ? { manager_score: e.manager_score } : { self_score: e.self_score }),
    }));

    const { data, error } = await supabase
      .from("self_evaluations")
      .upsert(upsertData, {
        onConflict: "period_id,employee_id,item_id",
      })
      .select();

    if (error) {
      console.error("본인 평가 저장 오류:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, evaluations: data });
  } catch (error) {
    console.error("본인 평가 저장 오류:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다" }, { status: 500 });
  }
}
