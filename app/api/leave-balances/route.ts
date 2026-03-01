import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, unauthorizedResponse } from "@/lib/api/auth";

// 연차 잔액 조회
export async function GET(request: NextRequest) {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const targetEmployeeId = searchParams.get("employeeId") || employeeId;

    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("leave_balances")
      .select("*")
      .eq("employee_id", targetEmployeeId)
      .order("cycle_year", { ascending: true });

    if (error) throw error;

    return NextResponse.json({ leaveBalances: data || [] });
  } catch (error) {
    console.error("연차 잔액 조회 실패:", error);
    return NextResponse.json(
      { error: "연차 잔액 조회에 실패했습니다." },
      { status: 500 }
    );
  }
}
