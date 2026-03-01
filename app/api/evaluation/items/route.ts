import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyUser } from "@/lib/auth/verify";
import { mapDepartmentToEvaluationType, extractDepartment } from "@/lib/evaluation/utils";

// 평가 항목 조회 (공통 + 유형별 직무)
export async function GET(request: NextRequest) {
  const user = await verifyUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const periodId = searchParams.get("period_id");
  const evaluationType = searchParams.get("evaluation_type"); // 생산, 디자인, 관리, 공통
  const category = searchParams.get("category"); // common, type, peer
  const employeeId = searchParams.get("employee_id"); // 직원 ID (평가 유형 자동 조회용)

  if (!periodId) {
    return NextResponse.json({ error: "period_id is required" }, { status: 400 });
  }

  const supabase = createServiceClient();

  // 직원 ID가 있으면 해당 직원의 평가 유형 결정
  let effectiveEvaluationType = evaluationType;

  if (employeeId && !evaluationType) {
    // 1. 직원의 평가 유형 설정 조회
    const { data: typeData } = await supabase
      .from("employee_evaluation_types")
      .select("evaluation_type")
      .eq("employee_id", employeeId)
      .eq("period_id", periodId)
      .single();

    if (typeData?.evaluation_type) {
      effectiveEvaluationType = typeData.evaluation_type;
    } else {
      // 2. 평가 유형 설정 없으면 부서 조회 후 매핑
      const { data: empData } = await supabase
        .from("employees")
        .select("department_id, departments(name)")
        .eq("id", employeeId)
        .single();

      if (empData?.departments) {
        const { name: deptName } = extractDepartment(empData.departments as { id: string; name: string } | { id: string; name: string }[] | null);
        if (deptName) {
          effectiveEvaluationType = mapDepartmentToEvaluationType(deptName);
        }
      }
    }
  }

  let query = supabase
    .from("evaluation_items")
    .select("*")
    .eq("period_id", periodId)
    .order("sort_order", { ascending: true });

  // 카테고리 필터
  if (category) {
    query = query.eq("category", category);
  }

  // 평가 유형 기반 항목 조회 (category = "type")
  if (category === "type" && effectiveEvaluationType) {
    query = query.eq("evaluation_type", effectiveEvaluationType);
  }
  // 공통 또는 다면평가 항목
  else if (category === "common" || category === "peer") {
    query = query.is("evaluation_type", null);
  }

  const { data, error } = await query;

  if (error) {
    console.error("평가 항목 조회 오류:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({
    items: data || [],
    effective_evaluation_type: effectiveEvaluationType,
  });
}
