import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyUser } from "@/lib/auth/verify";

// 같은 부서의 팀원 목록 조회 (다면평가용)
export async function GET(request: NextRequest) {
  const user = await verifyUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const periodId = searchParams.get("period_id");

  // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifyUser에서 확인됨)
  const supabase = createServiceClient();

  // 평가 기간 정보 조회 (연도 확인용)
  let cutoffDate: string | null = null;
  if (periodId) {
    const { data: periodData } = await supabase
      .from("evaluation_periods")
      .select("year")
      .eq("id", periodId)
      .single();

    if (periodData?.year) {
      // 평가 연도의 다음 해 1월 1일 이후 입사자는 제외
      cutoffDate = `${periodData.year + 1}-01-01`;
    }
  }

  // 같은 부서의 다른 팀원 목록 조회 (자기 자신 제외)
  // 평가 연도 이후 입사자 제외
  let query = supabase
    .from("employees")
    .select("id, name, position, department_id, join_date")
    .eq("department_id", user.department_id)
    .neq("id", user.id);

  if (cutoffDate) {
    query = query.lt("join_date", cutoffDate);
  }

  const { data: teamMembers, error: membersError } = await query.order("name");

  if (membersError) {
    console.error("팀원 목록 조회 오류:", membersError);
    return NextResponse.json({ error: membersError.message }, { status: 500 });
  }

  return NextResponse.json({
    currentUser: {
      id: user.id,
      name: user.name,
      department_id: user.department_id,
    },
    teamMembers: teamMembers || [],
  });
}
