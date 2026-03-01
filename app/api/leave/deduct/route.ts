import { NextRequest, NextResponse } from "next/server";
import { deductLeave } from "@/lib/leave/balance";

/**
 * POST /api/leave/deduct
 * 연차 차감 (음수 허용 - 미리 당겨쓰기 가능)
 * Body: { employeeId: string, cycleYear: number, daysToDeduct: number }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { employeeId, cycleYear, daysToDeduct } = body;

    if (!employeeId || !cycleYear || daysToDeduct === undefined) {
      return NextResponse.json(
        { error: "employeeId, cycleYear, and daysToDeduct are required" },
        { status: 400 }
      );
    }

    if (daysToDeduct <= 0) {
      return NextResponse.json(
        { error: "daysToDeduct must be greater than 0" },
        { status: 400 }
      );
    }

    const remainingDays = await deductLeave(employeeId, cycleYear, daysToDeduct);

    if (remainingDays === null) {
      return NextResponse.json(
        { error: "Failed to deduct leave (balance not found)" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      remaining_days: remainingDays,
      deducted_days: daysToDeduct,
      is_negative: remainingDays < 0,
    });
  } catch (error) {
    console.error("Failed to deduct leave:", error);
    return NextResponse.json(
      { error: "Failed to deduct leave" },
      { status: 500 }
    );
  }
}
