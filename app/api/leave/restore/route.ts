import { NextRequest, NextResponse } from "next/server";
import { restoreLeave } from "@/lib/leave/balance";

/**
 * POST /api/leave/restore
 * 연차 복구
 * Body: { employeeId: string, cycleYear: number, daysToRestore: number }
 */
export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { employeeId, cycleYear, daysToRestore } = body;

    if (!employeeId || !cycleYear || daysToRestore === undefined) {
      return NextResponse.json(
        { error: "employeeId, cycleYear, and daysToRestore are required" },
        { status: 400 }
      );
    }

    if (daysToRestore <= 0) {
      return NextResponse.json(
        { error: "daysToRestore must be greater than 0" },
        { status: 400 }
      );
    }

    const remainingDays = await restoreLeave(employeeId, cycleYear, daysToRestore);

    if (remainingDays === null) {
      return NextResponse.json(
        { error: "Failed to restore leave (insufficient used days or not found)" },
        { status: 400 }
      );
    }

    return NextResponse.json({
      success: true,
      remaining_days: remainingDays,
      restored_days: daysToRestore,
    });
  } catch (error) {
    console.error("Failed to restore leave:", error);
    return NextResponse.json(
      { error: "Failed to restore leave" },
      { status: 500 }
    );
  }
}
