import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse } from "@/lib/api/auth";

export async function GET() {
  try {
    const currentUser = await getAuthUser();
    if (!currentUser) return unauthorizedResponse();

    const supabase = createServiceClient();

    // 오늘 날짜 기준 2주 후 계산
    const today = new Date();
    const twoWeeksLater = new Date(today);
    twoWeeksLater.setDate(today.getDate() + 14);

    const todayStr = today.toISOString().split("T")[0];
    const twoWeeksLaterStr = twoWeeksLater.toISOString().split("T")[0];

    // 모든 팀의 최근 휴가 신청 조회 (오늘 ~ 2주 이내, 시작일 오름차순)
    const { data: leaveRequests, error: leaveError } = await supabase
      .from("leave_requests")
      .select(`
        id,
        user_id,
        type,
        start_date,
        end_date,
        days_count,
        reason,
        status,
        rejection_reason,
        employees:user_id (
          name,
          department_id,
          role
        )
      `)
      .gte("start_date", todayStr)
      .lte("start_date", twoWeeksLaterStr)
      .order("start_date", { ascending: true })
      .limit(5);

    if (leaveError) throw leaveError;

    // 데이터 변환
    const formattedRequests = (leaveRequests || []).map((request: any) => {
      let period = "";
      const startDate = request.start_date;
      const endDate = request.end_date;

      // 반차인 경우 (days_count가 0.5)
      if (request.days_count === 0.5) {
        period = `${startDate}`;
      }
      // 하루 휴가인 경우
      else if (startDate === endDate) {
        period = startDate;
      }
      // 여러 날 휴가인 경우
      else {
        period = `${startDate} ~ ${endDate}`;
      }

      return {
        id: request.id,
        user_id: request.user_id,
        name: request.employees?.name || "알 수 없음",
        type: request.type,
        start_date: request.start_date,
        end_date: request.end_date,
        period,
        reason: request.reason,
        status: request.status,
        rejection_reason: request.rejection_reason,
        requester_role: request.employees?.role,
        requester_department_id: request.employees?.department_id,
      };
    });

    return NextResponse.json({
      recentLeaveRequests: formattedRequests,
      currentUser: {
        id: currentUser.employeeId,
        role: currentUser.role,
        department_id: currentUser.department_id,
      },
    });
  } catch (error) {
    console.error("최근 휴가 신청 조회 실패:", error);
    return NextResponse.json(
      { error: "최근 휴가 신청 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}
