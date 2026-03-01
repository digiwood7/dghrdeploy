import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifySuperAdmin } from "@/lib/auth/verify";
import { extractDepartment } from "@/lib/evaluation/utils";

// 평가 유형 목록
export const EVALUATION_TYPES = ["생산", "디자인", "관리", "공통"] as const;
export type EvaluationType = (typeof EVALUATION_TYPES)[number];

// 직원별 평가 유형 조회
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

  const supabase = createServiceClient();

  // 해당 기간의 직원별 평가 유형 조회
  const { data: types, error } = await supabase
    .from("employee_evaluation_types")
    .select(`
      id,
      employee_id,
      evaluation_type,
      employees(id, name, position, department_id, departments(name))
    `)
    .eq("period_id", periodId);

  if (error) {
    console.error("평가 유형 조회 오류:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  // 평가 연도 조회 (입사일 필터링용)
  const { data: periodData } = await supabase
    .from("evaluation_periods")
    .select("year")
    .eq("id", periodId)
    .single();

  const cutoffDate = periodData?.year ? `${periodData.year + 1}-01-01` : null;

  // 전체 직원 목록 조회 (평가 유형 미설정 직원 포함)
  let employeeQuery = supabase
    .from("employees")
    .select("id, name, position, department_id, join_date, departments(name)")
    .order("name");

  if (cutoffDate) {
    employeeQuery = employeeQuery.lt("join_date", cutoffDate);
  }

  const { data: employees, error: empError } = await employeeQuery;

  if (empError) {
    console.error("직원 조회 오류:", empError);
    return NextResponse.json({ error: empError.message }, { status: 500 });
  }

  // 직원별 평가 유형 매핑
  const typeMap = new Map(types?.map((t) => [t.employee_id, t.evaluation_type]) || []);

  const employeesWithTypes = employees?.map((emp) => {
    const { name: deptName } = extractDepartment(emp.departments as { id: string; name: string } | { id: string; name: string }[] | null);
    return {
      ...emp,
      department_name: deptName || "미지정",
      evaluation_type: typeMap.get(emp.id) || null, // null = 소속 부서 기준
    };
  });

  return NextResponse.json({
    employees: employeesWithTypes || [],
    evaluation_types: EVALUATION_TYPES,
  });
}

// 직원별 평가 유형 저장 (upsert)
export async function POST(request: NextRequest) {
  const user = await verifySuperAdmin();

  if (!user) {
    return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { period_id, employee_types } = body;

    if (!period_id || !employee_types || !Array.isArray(employee_types)) {
      return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
    }

    const supabase = createServiceClient();

    // 기존 설정 삭제 후 새로 삽입 (해당 기간 전체)
    await supabase
      .from("employee_evaluation_types")
      .delete()
      .eq("period_id", period_id);

    // 평가 유형이 설정된 직원만 삽입 (null은 소속 부서 기준이므로 저장 안함)
    const inserts = employee_types
      .filter((et: { employee_id: string; evaluation_type: string | null }) => et.evaluation_type)
      .map((et: { employee_id: string; evaluation_type: string }) => ({
        period_id,
        employee_id: et.employee_id,
        evaluation_type: et.evaluation_type,
      }));

    if (inserts.length > 0) {
      const { error: insertError } = await supabase
        .from("employee_evaluation_types")
        .insert(inserts);

      if (insertError) {
        console.error("평가 유형 저장 오류:", insertError);
        return NextResponse.json({ error: insertError.message }, { status: 500 });
      }
    }

    return NextResponse.json({
      success: true,
      message: `${inserts.length}명의 평가 유형이 설정되었습니다.`,
    });
  } catch (error) {
    console.error("평가 유형 저장 오류:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다" }, { status: 500 });
  }
}
