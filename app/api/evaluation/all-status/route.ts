import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifySuperAdmin } from "@/lib/auth/verify";
import { extractDepartment } from "@/lib/evaluation/utils";

// 전체 직원 평가 현황 조회 (총괄책임자 전용)
export async function GET(request: NextRequest) {
  const user = await verifySuperAdmin();

  if (!user) {
    return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const periodId = searchParams.get("period_id");

  if (!periodId) {
    return NextResponse.json({ error: "period_id is required" }, { status: 400 });
  }

  // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifySuperAdmin에서 확인됨)
  const supabase = createServiceClient();

  // 0. 평가 기간 정보 조회 (연도 확인용)
  const { data: periodData, error: periodError } = await supabase
    .from("evaluation_periods")
    .select("year")
    .eq("id", periodId)
    .single();

  if (periodError) {
    console.error("평가 기간 조회 오류:", periodError);
    return NextResponse.json({ error: periodError.message }, { status: 500 });
  }

  const evaluationYear = periodData?.year;
  // 평가 연도의 다음 해 1월 1일 이후 입사자는 제외
  const cutoffDate = `${evaluationYear + 1}-01-01`;

  // 1~4. 모든 데이터를 병렬로 조회
  const [employeesResult, statusesResult, selfEvalsResult, peerEvalsResult] = await Promise.all([
    supabase
      .from("employees")
      .select(`id, name, position, department_id, join_date, departments(id, name)`)
      .lt("join_date", cutoffDate)
      .order("name"),
    supabase
      .from("evaluation_status")
      .select("*")
      .eq("period_id", periodId),
    supabase
      .from("self_evaluations")
      .select("employee_id, self_score, manager_score")
      .eq("period_id", periodId),
    supabase
      .from("peer_evaluations")
      .select("evaluatee_id, item_id, score")
      .eq("period_id", periodId),
  ]);

  if (employeesResult.error) {
    console.error("직원 조회 오류:", employeesResult.error);
    return NextResponse.json({ error: employeesResult.error.message }, { status: 500 });
  }
  if (statusesResult.error) {
    console.error("평가 상태 조회 오류:", statusesResult.error);
    return NextResponse.json({ error: statusesResult.error.message }, { status: 500 });
  }
  if (selfEvalsResult.error) {
    console.error("본인 평가 조회 오류:", selfEvalsResult.error);
    return NextResponse.json({ error: selfEvalsResult.error.message }, { status: 500 });
  }
  if (peerEvalsResult.error) {
    console.error("다면 평가 조회 오류:", peerEvalsResult.error);
    return NextResponse.json({ error: peerEvalsResult.error.message }, { status: 500 });
  }

  const employees = employeesResult.data;
  const statuses = statusesResult.data;
  const selfEvals = selfEvalsResult.data;
  const peerEvals = peerEvalsResult.data;

  // 5. 부서별로 그룹화
  const statusMap = new Map(statuses?.map((s) => [s.employee_id, s]) || []);

  // 본인 평가 점수 합계 계산
  const selfScoreMap = new Map<string, { selfTotal: number; managerTotal: number; count: number }>();
  selfEvals?.forEach((e) => {
    if (!selfScoreMap.has(e.employee_id)) {
      selfScoreMap.set(e.employee_id, { selfTotal: 0, managerTotal: 0, count: 0 });
    }
    const current = selfScoreMap.get(e.employee_id)!;
    current.selfTotal += e.self_score || 0;
    current.managerTotal += e.manager_score || 0;
    current.count++;
  });

  // 다면 평가 점수 계산 (항목별 평균을 구한 후 합산)
  // 1단계: evaluatee별, item별 점수 수집
  const peerByEmployeeItem = new Map<string, Map<string, number[]>>();
  peerEvals?.forEach((e) => {
    if (e.score === null) return;
    if (!peerByEmployeeItem.has(e.evaluatee_id)) {
      peerByEmployeeItem.set(e.evaluatee_id, new Map());
    }
    const itemMap = peerByEmployeeItem.get(e.evaluatee_id)!;
    if (!itemMap.has(e.item_id)) {
      itemMap.set(e.item_id, []);
    }
    itemMap.get(e.item_id)!.push(e.score);
  });

  // 2단계: 항목별 평균을 합산하여 최종 다면점수 산출
  const peerScoreMap = new Map<string, { total: number; count: number }>();
  peerByEmployeeItem.forEach((itemMap, employeeId) => {
    let total = 0;
    let itemCount = 0;
    itemMap.forEach((scores) => {
      if (scores.length > 0) {
        total += scores.reduce((a, b) => a + b, 0) / scores.length;
        itemCount++;
      }
    });
    peerScoreMap.set(employeeId, { total, count: itemCount });
  });

  // 부서별로 그룹화
  const departmentMap = new Map<string, {
    department_id: string;
    department_name: string;
    employees: Array<{
      id: string;
      name: string;
      position: string;
      self_eval_completed: boolean;
      peer_eval_completed: boolean;
      manager_eval_completed: boolean;
      self_score_total: number;
      manager_score_total: number;
      peer_score_total: number;
      peer_score_count: number;
      final_comment: string | null;
    }>;
  }>();

  employees?.forEach((emp) => {
    const dept = extractDepartment(emp.departments as { id: string; name: string } | { id: string; name: string }[] | null);
    const deptId = dept.id || "unknown";
    const deptName = dept.name || "미지정";

    if (!departmentMap.has(deptId)) {
      departmentMap.set(deptId, {
        department_id: deptId,
        department_name: deptName,
        employees: [],
      });
    }

    const status = statusMap.get(emp.id);
    const selfScores = selfScoreMap.get(emp.id);
    const peerScores = peerScoreMap.get(emp.id);

    departmentMap.get(deptId)!.employees.push({
      id: emp.id,
      name: emp.name,
      position: emp.position,
      self_eval_completed: status?.self_eval_completed || false,
      peer_eval_completed: status?.peer_eval_completed || false,
      manager_eval_completed: status?.manager_eval_completed || false,
      self_score_total: selfScores?.selfTotal || 0,
      manager_score_total: selfScores?.managerTotal || 0,
      peer_score_total: peerScores?.total || 0,
      peer_score_count: peerScores?.count || 0,
      final_comment: status?.final_comment || null,
    });
  });

  const departments = Array.from(departmentMap.values()).sort((a, b) =>
    a.department_name.localeCompare(b.department_name)
  );

  // 전체 통계
  const totalEmployees = employees?.length || 0;
  const completedSelfEval = statuses?.filter((s) => s.self_eval_completed).length || 0;
  const completedPeerEval = statuses?.filter((s) => s.peer_eval_completed).length || 0;
  const completedManagerEval = statuses?.filter((s) => s.manager_eval_completed).length || 0;

  return NextResponse.json({
    departments,
    summary: {
      total_employees: totalEmployees,
      self_eval_completed: completedSelfEval,
      peer_eval_completed: completedPeerEval,
      manager_eval_completed: completedManagerEval,
    },
  });
}
