import { NextRequest, NextResponse } from "next/server";
import { getLeaveCalculationDetails } from "@/lib/leave/accrual";
import { getLeaveCycleYear } from "@/lib/leave/utils";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * GET /api/leave/calculate?employeeId=xxx&cycleYear=1
 * 연차 발생 계산 (미리보기/디버깅용)
 */
export async function GET(request: NextRequest) {
  try {
    const { searchParams } = new URL(request.url);
    const employeeId = searchParams.get("employeeId");
    const cycleYearParam = searchParams.get("cycleYear");

    if (!employeeId) {
      return NextResponse.json(
        { error: "employeeId is required" },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // 직원 정보 조회
    const { data: employee } = await supabase
      .from("employees")
      .select("id, name, leave_start_date")
      .eq("id", employeeId)
      .single();

    if (!employee) {
      return NextResponse.json(
        { error: "Employee not found" },
        { status: 404 }
      );
    }

    if (!employee.leave_start_date) {
      return NextResponse.json(
        { error: "Employee leave_start_date is not set" },
        { status: 400 }
      );
    }

    // 주기 연도 결정
    let cycleYear: number;
    if (cycleYearParam) {
      cycleYear = parseInt(cycleYearParam, 10);
    } else {
      // 현재 주기 연도 자동 계산
      cycleYear = getLeaveCycleYear(employee.leave_start_date);
      if (cycleYear === 0) {
        return NextResponse.json(
          { error: "Employee has not started their leave cycle yet" },
          { status: 400 }
        );
      }
    }

    // 연차 계산 상세 정보
    const details = getLeaveCalculationDetails(employee.leave_start_date, cycleYear);

    return NextResponse.json({
      employee_id: employeeId,
      employee_name: employee.name,
      ...details,
    });
  } catch (error) {
    console.error("Failed to calculate leave:", error);
    return NextResponse.json(
      { error: "Failed to calculate leave" },
      { status: 500 }
    );
  }
}
