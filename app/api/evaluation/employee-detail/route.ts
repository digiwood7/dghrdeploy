import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifySuperAdmin } from "@/lib/auth/verify";
import { mapDepartmentToEvaluationType, extractDepartment } from "@/lib/evaluation/utils";

// 특정 직원의 평가 상세 조회 (총괄책임자 전용)
export async function GET(request: NextRequest) {
  const user = await verifySuperAdmin();

  if (!user) {
    return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const periodId = searchParams.get("period_id");
  const targetEmployeeId = searchParams.get("employee_id");

  if (!periodId || !targetEmployeeId) {
    return NextResponse.json({ error: "period_id와 employee_id가 필요합니다" }, { status: 400 });
  }

  // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifySuperAdmin에서 확인됨)
  const supabase = createServiceClient();

  // 1~6. 직원 정보, 평가 상태, 본인평가, 다면평가(받은/준), 평가유형을 병렬 조회
  const [employeeResult, statusResult, selfEvalsResult, peerReceivedResult, peerGivenResult, evalTypeResult] = await Promise.all([
    supabase
      .from("employees")
      .select(`id, name, position, department_id, departments(id, name)`)
      .eq("id", targetEmployeeId)
      .single(),
    supabase
      .from("evaluation_status")
      .select("*")
      .eq("period_id", periodId)
      .eq("employee_id", targetEmployeeId)
      .single(),
    supabase
      .from("self_evaluations")
      .select(`*, item:evaluation_items(id, category, item_name, item_description, sort_order, department_id)`)
      .eq("period_id", periodId)
      .eq("employee_id", targetEmployeeId),
    supabase
      .from("peer_evaluations")
      .select(`*, evaluator:employees!peer_evaluations_evaluator_id_fkey(id, name), item:evaluation_items(id, item_name, item_description, sort_order)`)
      .eq("period_id", periodId)
      .eq("evaluatee_id", targetEmployeeId),
    supabase
      .from("peer_evaluations")
      .select(`*, evaluatee:employees!peer_evaluations_evaluatee_id_fkey(id, name), item:evaluation_items(id, item_name, item_description, sort_order)`)
      .eq("period_id", periodId)
      .eq("evaluator_id", targetEmployeeId),
    supabase
      .from("employee_evaluation_types")
      .select("evaluation_type")
      .eq("employee_id", targetEmployeeId)
      .eq("period_id", periodId)
      .single(),
  ]);

  const employee = employeeResult.data;
  if (employeeResult.error) {
    console.error("직원 조회 오류:", employeeResult.error);
    return NextResponse.json({ error: employeeResult.error.message }, { status: 500 });
  }

  const status = statusResult.data;
  // 상태가 없어도 OK (아직 평가 안 한 경우)

  const selfEvals = selfEvalsResult.data;
  if (selfEvalsResult.error) {
    console.error("본인 평가 조회 오류:", selfEvalsResult.error);
    return NextResponse.json({ error: selfEvalsResult.error.message }, { status: 500 });
  }

  const peerEvalsReceived = peerReceivedResult.data;
  if (peerReceivedResult.error) {
    console.error("다면 평가(받은) 조회 오류:", peerReceivedResult.error);
    return NextResponse.json({ error: peerReceivedResult.error.message }, { status: 500 });
  }

  const peerEvalsGiven = peerGivenResult.data;
  if (peerGivenResult.error) {
    console.error("다면 평가(준) 조회 오류:", peerGivenResult.error);
    return NextResponse.json({ error: peerGivenResult.error.message }, { status: 500 });
  }

  const evalTypeData = evalTypeResult.data;

  // departments는 단일 객체 또는 배열일 수 있음
  const dept = extractDepartment(employee?.departments as { id: string; name: string } | { id: string; name: string }[] | null);
  const evaluationType = evalTypeData?.evaluation_type;

  // 7. 평가 항목 조회 (공통 + 유형별) - 직원 정보에 의존하므로 순차 실행
  const effectiveEvalType = evaluationType || (dept.name ? mapDepartmentToEvaluationType(dept.name) : "공통");

  const { data: allItems, error: itemsError } = await supabase
    .from("evaluation_items")
    .select("*")
    .eq("period_id", periodId)
    .or(`category.eq.common,category.eq.peer,and(category.eq.type,evaluation_type.eq.${effectiveEvalType})`)
    .order("sort_order");

  if (itemsError) {
    console.error("평가 항목 조회 오류:", itemsError);
  }

  // 점수 맵 생성
  const selfScoreMap = new Map(
    selfEvals?.map((e) => [e.item_id, { self_score: e.self_score, manager_score: e.manager_score }])
  );

  // 받은 다면 평가 평균 계산 (항목별)
  const peerReceivedByItem = new Map<string, number[]>();
  peerEvalsReceived?.forEach((e) => {
    if (!peerReceivedByItem.has(e.item_id)) {
      peerReceivedByItem.set(e.item_id, []);
    }
    if (e.score !== null) {
      peerReceivedByItem.get(e.item_id)!.push(e.score);
    }
  });

  const peerAvgByItem: Record<string, number> = {};
  peerReceivedByItem.forEach((scores, itemId) => {
    if (scores.length > 0) {
      peerAvgByItem[itemId] = scores.reduce((a, b) => a + b, 0) / scores.length;
    }
  });

  // 항목별 점수 정리
  const commonItems = allItems?.filter((i) => i.category === "common") || [];
  const typeItems = allItems?.filter((i) => i.category === "type") || [];
  const peerItems = allItems?.filter((i) => i.category === "peer") || [];

  const selfEvaluations = [...commonItems, ...typeItems].map((item) => ({
    ...item,
    self_score: selfScoreMap.get(item.id)?.self_score ?? null,
    manager_score: selfScoreMap.get(item.id)?.manager_score ?? null,
  }));

  const peerEvaluations = peerItems.map((item) => ({
    ...item,
    avg_score: peerAvgByItem[item.id] ?? null,
    evaluator_count: peerReceivedByItem.get(item.id)?.length || 0,
  }));

  return NextResponse.json({
    employee: {
      id: employee?.id,
      name: employee?.name,
      position: employee?.position,
      department_name: dept.name,
    },
    status: status || {
      self_eval_completed: false,
      peer_eval_completed: false,
      manager_eval_completed: false,
      final_comment: null,
      manager_comment: null,
    },
    self_evaluations: selfEvaluations,
    peer_evaluations: peerEvaluations,
    peer_evals_received: peerEvalsReceived,
    peer_evals_given: peerEvalsGiven,
  });
}
