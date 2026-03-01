import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyUser } from "@/lib/auth/verify";

// 다면 평가 조회
export async function GET(request: NextRequest) {
  const user = await verifyUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const periodId = searchParams.get("period_id");
  const requestedEvaluatorId = searchParams.get("evaluator_id");
  const evaluateeId = searchParams.get("evaluatee_id"); // 특정 대상자만 조회 시

  // 다른 사람이 평가한 내용 조회는 super_admin만 가능
  const evaluatorId = requestedEvaluatorId || user.id;
  if (evaluatorId !== user.id && user.role !== "super_admin") {
    return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
  }

  if (!periodId) {
    return NextResponse.json({ error: "period_id is required" }, { status: 400 });
  }

  // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifyUser에서 확인됨)
  const supabase = createServiceClient();

  let query = supabase
    .from("peer_evaluations")
    .select(`
      *,
      evaluatee:employees!peer_evaluations_evaluatee_id_fkey(id, name, position),
      item:evaluation_items(id, item_name, item_description, sort_order)
    `)
    .eq("period_id", periodId)
    .eq("evaluator_id", evaluatorId);

  if (evaluateeId) {
    query = query.eq("evaluatee_id", evaluateeId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("다면 평가 조회 오류:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ evaluations: data || [] });
}

// 다면 평가 저장 (upsert)
export async function POST(request: NextRequest) {
  const user = await verifyUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const body = await request.json();
    const { period_id, evaluatee_id, evaluations } = body;

    if (!period_id || !evaluatee_id || !evaluations || !Array.isArray(evaluations)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    // 자기 자신을 평가할 수 없음
    if (evaluatee_id === user.id) {
      return NextResponse.json({ error: "자기 자신은 평가할 수 없습니다" }, { status: 400 });
    }

    // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifyUser에서 확인됨)
    const supabase = createServiceClient();

    // 각 평가 항목 upsert
    const upsertData = evaluations.map((e: { item_id: string; score: number }) => ({
      period_id,
      evaluator_id: user.id,
      evaluatee_id,
      item_id: e.item_id,
      score: e.score,
    }));

    const { data, error } = await supabase
      .from("peer_evaluations")
      .upsert(upsertData, {
        onConflict: "period_id,evaluator_id,evaluatee_id,item_id",
      })
      .select();

    if (error) {
      console.error("다면 평가 저장 오류:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, evaluations: data });
  } catch (error) {
    console.error("다면 평가 저장 오류:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다" }, { status: 500 });
  }
}
