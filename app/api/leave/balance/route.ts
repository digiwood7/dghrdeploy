import { NextRequest, NextResponse } from "next/server";
import {
  getLeaveBalance,
  createLeaveBalance,
  createLeaveBalanceWithCarryover,
  getAllLeaveBalances,
  getRemainingLeave,
} from "@/lib/leave/balance";
import { calculateTotalLeaveByCycle } from "@/lib/leave/accrual";
import { getLeaveCycleYear } from "@/lib/leave/utils";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * GET /api/leave/balance?employeeId=xxx&cycleYear=1
 * 연차 잔액 조회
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

    // 특정 주기 조회
    if (cycleYearParam) {
      const cycleYear = parseInt(cycleYearParam, 10);
      const balance = await getLeaveBalance(employeeId, cycleYear);

      if (!balance) {
        return NextResponse.json(
          { error: "Leave balance not found" },
          { status: 404 }
        );
      }

      // 잔여 연차 계산
      const remaining = balance.total_days - balance.used_days;

      return NextResponse.json({
        ...balance,
        remaining_days: remaining,
      });
    }

    // 전체 주기 조회
    const balances = await getAllLeaveBalances(employeeId);
    const balancesWithRemaining = balances.map((balance) => ({
      ...balance,
      remaining_days: balance.total_days - balance.used_days,
    }));

    return NextResponse.json(balancesWithRemaining);
  } catch (error) {
    console.error("Failed to fetch leave balance:", error);
    return NextResponse.json(
      { error: "Failed to fetch leave balance" },
      { status: 500 }
    );
  }
}

/**
 * POST /api/leave/balance
 * 연차 잔액 생성 (연차 발생)
 * Body: { employeeId: string, cycleYear: number, useCarryover?: boolean }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { employeeId, cycleYear, useCarryover = true } = body;

    if (!employeeId || !cycleYear) {
      return NextResponse.json(
        { error: "employeeId and cycleYear are required" },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    // 직원 정보 조회하여 leave_start_date 확인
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

    // 이미 존재하는지 확인
    const existingBalance = await getLeaveBalance(employeeId, cycleYear);
    if (existingBalance) {
      return NextResponse.json(
        { error: "Leave balance already exists for this cycle year" },
        { status: 409 }
      );
    }

    // 연차 발생 계산
    const totalDays = calculateTotalLeaveByCycle(employee.leave_start_date, cycleYear);

    let newBalance;

    // 이월 로직 사용 여부 확인
    if (useCarryover && cycleYear > 1) {
      const previousCycleYear = cycleYear - 1;
      newBalance = await createLeaveBalanceWithCarryover(
        employeeId,
        previousCycleYear,
        cycleYear,
        totalDays
      );
    } else {
      // 이월 없이 새 잔액 생성
      newBalance = await createLeaveBalance(employeeId, cycleYear, totalDays);
    }

    if (!newBalance) {
      return NextResponse.json(
        { error: "Failed to create leave balance" },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        ...newBalance,
        remaining_days: newBalance.total_days - newBalance.used_days,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Failed to create leave balance:", error);
    return NextResponse.json(
      { error: "Failed to create leave balance" },
      { status: 500 }
    );
  }
}
