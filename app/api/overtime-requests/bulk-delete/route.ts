import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isSuperAdmin } from "@/lib/api/auth";

// 연장근로 신청 일괄 삭제
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const { ids } = await request.json();

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "삭제할 연장근로 신청 ID가 필요합니다." },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // 관리자가 아닌 경우 본인 신청만 삭제 가능
    if (!isSuperAdmin(user.role)) {
      const { data: requests } = await supabase
        .from("overtime_requests")
        .select("id, user_id")
        .in("id", ids);

      const unauthorized = requests?.some(r => r.user_id !== user.employeeId);
      if (unauthorized) {
        return forbiddenResponse("본인의 연장근로 신청만 삭제할 수 있습니다.");
      }
    }

    const { error } = await supabase.from("overtime_requests").delete().in("id", ids);
    if (error) throw error;

    return NextResponse.json({ message: `${ids.length}개의 연장근로 신청이 삭제되었습니다.` });
  } catch (error) {
    console.error("연장근로 신청 일괄 삭제 실패:", error);
    return NextResponse.json(
      { error: "연장근로 신청 일괄 삭제에 실패했습니다." },
      { status: 500 }
    );
  }
}
