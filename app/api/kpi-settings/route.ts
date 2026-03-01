import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, getAuthUser, unauthorizedResponse, forbiddenResponse, isSuperAdmin } from "@/lib/api/auth";

export async function GET(request: NextRequest) {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const departmentId = searchParams.get("department_id");
    const employeeIdParam = searchParams.get("employee_id");

    const supabase = createServiceClient();
    let query = supabase.from("kpi_settings").select("*").order("sort_order");

    if (category) {
      query = query.eq("category", category);
      // team 카테고리는 반드시 department_id로 필터
      if (category === "team" && !departmentId) {
        return NextResponse.json({ settings: [] });
      }
      // personal 카테고리는 반드시 employee_id로 필터
      if (category === "personal" && !employeeIdParam) {
        return NextResponse.json({ settings: [] });
      }
    }
    if (departmentId) query = query.eq("department_id", departmentId);
    if (employeeIdParam) query = query.eq("employee_id", employeeIdParam);

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json({ settings: data || [] });
  } catch (error) {
    console.error("KPI 설정 조회 실패:", error);
    return NextResponse.json({ error: "KPI 설정 조회에 실패했습니다." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isSuperAdmin(user.role)) return forbiddenResponse();

    const supabase = createServiceClient();

    const body = await request.json();
    const { data, error } = await supabase.from("kpi_settings").insert(body).select().single();
    if (error) throw error;

    return NextResponse.json({ setting: data });
  } catch (error) {
    console.error("KPI 설정 생성 실패:", error);
    return NextResponse.json({ error: "KPI 설정 생성에 실패했습니다." }, { status: 500 });
  }
}
