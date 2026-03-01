import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthEmployeeId, getAuthUser, unauthorizedResponse } from "@/lib/api/auth";

export async function GET(request: NextRequest) {
  try {
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const year = searchParams.get("year");
    const targetEmployeeId = searchParams.get("employee_id");

    const supabase = createServiceClient();
    let query = supabase.from("kpi_records").select("*");

    if (year) query = query.eq("year", parseInt(year));
    if (targetEmployeeId) query = query.eq("employee_id", targetEmployeeId);

    const { data, error } = await query;
    if (error) throw error;

    return NextResponse.json({ records: data || [] });
  } catch (error) {
    console.error("KPI 개인평가 조회 실패:", error);
    return NextResponse.json({ error: "KPI 개인평가 조회에 실패했습니다." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const currentUser = await getAuthUser();
    if (!currentUser) return unauthorizedResponse();

    const supabase = createServiceClient();

    const body = await request.json();
    const items: Array<{
      employee_id: string;
      setting_id: string;
      year: number;
      self_score?: number | null;
      manager_score?: number | null;
    }> = Array.isArray(body) ? body : [body];

    const upsertData = items.map((item) => {
      const record: Record<string, unknown> = {
        employee_id: item.employee_id,
        setting_id: item.setting_id,
        year: item.year,
        updated_at: new Date().toISOString(),
      };

      if (currentUser.role === "super_admin") {
        // 총괄책임자: 평가자 점수 입력
        if (item.manager_score !== undefined) {
          record.manager_score = item.manager_score;
          record.evaluated_by = currentUser.employeeId;
        }
      } else {
        // 일반/팀장: 본인 점수 입력 (자기 자신만)
        if (item.employee_id !== currentUser.employeeId) {
          return null; // skip
        }
        if (item.self_score !== undefined) {
          record.self_score = item.self_score;
        }
      }

      return record;
    }).filter(Boolean);

    if (upsertData.length === 0) {
      return NextResponse.json({ error: "저장할 데이터가 없습니다." }, { status: 400 });
    }

    const { data, error } = await supabase
      .from("kpi_records")
      .upsert(upsertData, { onConflict: "employee_id,setting_id,year" })
      .select();
    if (error) throw error;

    return NextResponse.json({ records: data });
  } catch (error) {
    console.error("KPI 개인평가 저장 실패:", error);
    return NextResponse.json({ error: "KPI 개인평가 저장에 실패했습니다." }, { status: 500 });
  }
}
