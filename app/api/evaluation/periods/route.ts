import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyUser, verifySuperAdmin } from "@/lib/auth/verify";

// 평가 기간 조회
export async function GET(request: NextRequest) {
  const user = await verifyUser();

  if (!user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  const { searchParams } = new URL(request.url);
  const year = searchParams.get("year");
  const all = searchParams.get("all");

  // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifyUser에서 확인됨)
  const supabase = createServiceClient();

  // 총괄책임자가 모든 기간 조회 요청 시
  if (all === "true" && user.role === "super_admin") {
    const { data, error } = await supabase
      .from("evaluation_periods")
      .select("*")
      .order("year", { ascending: false });

    if (error) {
      console.error("평가 기간 목록 조회 오류:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ periods: data || [] });
  }

  // 특정 년도 조회 (총괄책임자용)
  if (year && user.role === "super_admin") {
    const { data, error } = await supabase
      .from("evaluation_periods")
      .select("*")
      .eq("year", parseInt(year))
      .single();

    if (error && error.code !== "PGRST116") {
      console.error("평가 기간 조회 오류:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ period: data || null });
  }

  // 일반 사용자: 오늘 날짜 기준으로 활성화된 평가 기간 조회
  const today = new Date().toISOString().split("T")[0];

  const { data, error } = await supabase
    .from("evaluation_periods")
    .select("*")
    .eq("is_active", true)
    .lte("start_date", today)
    .gte("end_date", today)
    .order("year", { ascending: false })
    .limit(1)
    .single();

  if (error && error.code !== "PGRST116") {
    console.error("평가 기간 조회 오류:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ period: data || null });
}

// 평가 기간 생성/수정 (총괄책임자 전용)
export async function POST(request: NextRequest) {
  const user = await verifySuperAdmin();

  if (!user) {
    return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { year, title, start_date, end_date, is_active } = body;

    if (!year || !title || !start_date || !end_date) {
      return NextResponse.json({ error: "필수 항목이 누락되었습니다" }, { status: 400 });
    }

    // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifySuperAdmin에서 확인됨)
    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("evaluation_periods")
      .upsert(
        {
          year,
          title,
          start_date,
          end_date,
          is_active: is_active ?? true,
          created_by: user.id,
        },
        { onConflict: "year" }
      )
      .select()
      .single();

    if (error) {
      console.error("평가 기간 저장 오류:", error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true, period: data });
  } catch (error) {
    console.error("평가 기간 저장 오류:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다" }, { status: 500 });
  }
}

// 평가 기간 삭제 (총괄책임자 전용)
export async function DELETE(request: NextRequest) {
  const user = await verifySuperAdmin();

  if (!user) {
    return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
  }

  const { searchParams } = new URL(request.url);
  const periodId = searchParams.get("id");

  if (!periodId) {
    return NextResponse.json({ error: "id가 필요합니다" }, { status: 400 });
  }

  // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifySuperAdmin에서 확인됨)
  const supabase = createServiceClient();

  const { error } = await supabase.from("evaluation_periods").delete().eq("id", periodId);

  if (error) {
    console.error("평가 기간 삭제 오류:", error);
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ success: true });
}
