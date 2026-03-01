import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, unauthorizedResponse } from "@/lib/api/auth";

export async function GET() {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const supabase = createServiceClient();

    // 1. 직원의 check_in_location_id 조회
    const { data: employee, error: empError } = await supabase
      .from("employees")
      .select("check_in_location_id")
      .eq("id", employeeId)
      .single();

    if (empError) {
      console.error("직원 정보 조회 실패:", empError);
      return NextResponse.json(
        { error: "직원 정보를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    // 출퇴근 위치가 설정되지 않은 경우
    if (!employee.check_in_location_id) {
      return NextResponse.json({ workplace: null });
    }

    // 2. 작업장 정보 조회
    const { data: workplace, error: wpError } = await supabase
      .from("work_places")
      .select("id, name, latitude, longitude, radius_meter")
      .eq("id", employee.check_in_location_id)
      .single();

    if (wpError) {
      console.error("작업장 정보 조회 실패:", wpError);
      return NextResponse.json(
        { error: "작업장 정보를 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    return NextResponse.json({ workplace });
  } catch (error) {
    console.error("작업장 정보 조회 오류:", error);
    return NextResponse.json(
      { error: "서버 오류가 발생했습니다." },
      { status: 500 }
    );
  }
}
