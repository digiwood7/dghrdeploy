import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifySuperAdmin } from "@/lib/auth/verify";

// 인사평가 관련 DB 전체 리셋 (총괄책임자 전용)
export async function POST(request: NextRequest) {
  const user = await verifySuperAdmin();

  if (!user) {
    return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { confirm } = body;

    // 안전을 위한 확인
    if (confirm !== "RESET_ALL_EVALUATION_DATA") {
      return NextResponse.json(
        { error: "확인 코드가 올바르지 않습니다. confirm: 'RESET_ALL_EVALUATION_DATA' 필요" },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // 순서대로 삭제 (FK 제약 조건 고려)
    const tables = [
      "employee_evaluation_types", // 평가 유형 설정
      "peer_evaluations",
      "self_evaluations",
      "evaluation_status",
      "evaluation_items",
      "evaluation_periods",
    ];

    const errors: string[] = [];

    for (const table of tables) {
      const { error } = await supabase
        .from(table)
        .delete()
        .gte("created_at", "1900-01-01");

      if (error) {
        errors.push(`${table}: ${error.message}`);
      }
    }

    // 삭제 후 각 테이블 확인
    const finalCounts: Record<string, number> = {};
    for (const table of tables) {
      const { count } = await supabase
        .from(table)
        .select("*", { count: "exact", head: true });
      finalCounts[table] = count || 0;
    }

    if (errors.length > 0) {
      return NextResponse.json({
        success: false,
        message: "일부 테이블 삭제 중 오류 발생",
        errors,
        remaining_counts: finalCounts,
      });
    }

    return NextResponse.json({
      success: true,
      message: "인사평가 관련 데이터가 모두 삭제되었습니다.",
      remaining_counts: finalCounts,
    });
  } catch (error) {
    console.error("리셋 오류:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다" }, { status: 500 });
  }
}
