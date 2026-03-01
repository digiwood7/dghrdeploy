import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, unauthorizedResponse } from "@/lib/api/auth";

// 사번 중복 확인
export async function GET(request: NextRequest) {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const employeeNumber = searchParams.get("employeeNumber");
    const excludeId = searchParams.get("excludeId");

    if (!employeeNumber) {
      return NextResponse.json(
        { error: "사번이 필요합니다." },
        { status: 400 }
      );
    }

    const supabase = createServiceClient();

    let query = supabase
      .from("employees")
      .select("id")
      .eq("employee_number", employeeNumber);

    if (excludeId) {
      query = query.neq("id", excludeId);
    }

    const { data, error } = await query;

    if (error) throw error;

    return NextResponse.json({ exists: data && data.length > 0 });
  } catch (error) {
    console.error("사번 중복 확인 실패:", error);
    return NextResponse.json(
      { error: "사번 중복 확인에 실패했습니다." },
      { status: 500 }
    );
  }
}
