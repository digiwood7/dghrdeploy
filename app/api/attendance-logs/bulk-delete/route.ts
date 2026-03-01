import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isManagerOrAbove } from "@/lib/api/auth";

// 출퇴근 기록 일괄 삭제
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isManagerOrAbove(user.role)) return forbiddenResponse("출퇴근 기록 삭제 권한이 없습니다.");

    const { ids } = await request.json();

    if (!ids || !Array.isArray(ids) || ids.length === 0) {
      return NextResponse.json(
        { error: "삭제할 출퇴근 기록 ID가 필요합니다." },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();
    const { error } = await supabase.from("attendance_logs").delete().in("id", ids);
    if (error) throw error;

    return NextResponse.json({ message: `${ids.length}개의 출퇴근 기록이 삭제되었습니다.` });
  } catch (error) {
    console.error("출퇴근 기록 일괄 삭제 실패:", error);
    return NextResponse.json(
      { error: "출퇴근 기록 일괄 삭제에 실패했습니다." },
      { status: 500 }
    );
  }
}
