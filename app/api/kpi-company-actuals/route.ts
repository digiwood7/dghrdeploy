import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, getAuthUser, unauthorizedResponse, forbiddenResponse } from "@/lib/api/auth";

export async function GET(request: NextRequest) {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const year = searchParams.get("year");
    const settingId = searchParams.get("setting_id");

    const supabase = createServiceClient();
    let query = supabase.from("kpi_company_actuals").select("*").order("month");

    if (year) query = query.eq("year", parseInt(year));
    if (settingId) query = query.eq("setting_id", settingId);

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json({ actuals: data || [] });
  } catch (error) {
    console.error("KPI 실적 조회 실패:", error);
    return NextResponse.json({ error: "KPI 실적 조회에 실패했습니다." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const supabase = createServiceClient();

    const body = await request.json();
    const items: Array<{ setting_id: string; year: number; month: number; actual_value: number }> =
      Array.isArray(body) ? body : [body];

    // 각 항목의 설정 정보를 확인하여 권한 검증
    for (const item of items) {
      const { data: setting } = await supabase
        .from("kpi_settings")
        .select("category, department_id")
        .eq("id", item.setting_id)
        .single();

      if (!setting) continue;

      if (setting.category === "company" && user.role !== "super_admin") {
        return forbiddenResponse("회사 KPI는 총괄책임자만 입력할 수 있습니다.");
      }

      if (setting.category === "team") {
        if (user.role === "user") {
          return forbiddenResponse("팀 KPI 입력 권한이 없습니다.");
        }
        if (user.role === "manager" && user.department_id !== setting.department_id) {
          return forbiddenResponse("자기 팀의 KPI만 입력할 수 있습니다.");
        }
      }
    }

    // upsert
    const upsertData = items.map((item) => ({
      setting_id: item.setting_id,
      year: item.year,
      month: item.month,
      actual_value: item.actual_value,
      updated_by: user.employeeId,
      updated_at: new Date().toISOString(),
    }));

    const { data, error } = await supabase
      .from("kpi_company_actuals")
      .upsert(upsertData, { onConflict: "setting_id,year,month" })
      .select();
    if (error) throw error;

    return NextResponse.json({ actuals: data });
  } catch (error) {
    console.error("KPI 실적 저장 실패:", error);
    return NextResponse.json({ error: "KPI 실적 저장에 실패했습니다." }, { status: 500 });
  }
}
