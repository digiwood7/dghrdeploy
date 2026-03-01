import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, isManagerOrAbove } from "@/lib/api/auth";

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    // manager 이상만 배지 카운트 제공
    if (!isManagerOrAbove(user.role)) {
      return NextResponse.json({ leave: 0, overtime: 0 });
    }

    const supabase = createServiceClient();

    const [leaveRes, overtimeRes] = await Promise.all([
      supabase
        .from("leave_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "승인요청"),
      supabase
        .from("overtime_requests")
        .select("id", { count: "exact", head: true })
        .eq("status", "승인요청"),
    ]);

    return NextResponse.json({
      leave: leaveRes.count ?? 0,
      overtime: overtimeRes.count ?? 0,
    });
  } catch (error) {
    console.error("배지 카운트 조회 에러:", error);
    return NextResponse.json({ leave: 0, overtime: 0 });
  }
}
