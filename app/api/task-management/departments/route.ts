import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse } from "@/lib/api/auth";

export async function GET() {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const supabase = createServiceClient();

    if (user.role === "super_admin") {
      const { data, error } = await supabase
        .from("departments")
        .select("id, name")
        .order("name");
      if (error) throw error;
      return NextResponse.json({ departments: data || [] });
    }

    // manager/user: 본인 부서만
    if (!user.department_id) {
      return NextResponse.json({ departments: [] });
    }

    const { data, error } = await supabase
      .from("departments")
      .select("id, name")
      .eq("id", user.department_id);
    if (error) throw error;

    return NextResponse.json({ departments: data || [] });
  } catch (error) {
    console.error("업무관리 부서 목록 조회 실패:", error);
    return NextResponse.json({ error: "부서 목록 조회에 실패했습니다." }, { status: 500 });
  }
}
