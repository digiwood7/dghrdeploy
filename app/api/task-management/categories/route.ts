import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isManagerOrAbove } from "@/lib/api/auth";

const DEFAULT_TYPES = ["주간", "월간", "루틴"];
const DEFAULT_STATUSES = ["대기", "진행중", "완료", "루틴"];

async function ensureDefaults(supabase: ReturnType<typeof createServiceClient>, departmentId: string) {
  // 해당 부서에 카테고리가 있는지 확인
  const { data: existing } = await supabase
    .from("task_categories")
    .select("id")
    .eq("department_id", departmentId)
    .limit(1);

  if (existing && existing.length > 0) return;

  // 기본 카테고리 생성
  const inserts = [
    ...DEFAULT_TYPES.map((label, i) => ({
      department_id: departmentId,
      kind: "type" as const,
      label,
      sort_order: i,
    })),
    ...DEFAULT_STATUSES.map((label, i) => ({
      department_id: departmentId,
      kind: "status" as const,
      label,
      sort_order: i,
    })),
  ];

  await supabase.from("task_categories").insert(inserts);
}

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const departmentId = searchParams.get("department_id");

    if (!departmentId) {
      return NextResponse.json({ error: "department_id가 필요합니다." }, { status: 400 });
    }

    // 권한: super_admin은 전체, 나머지는 본인 부서만
    if (user.role !== "super_admin" && user.department_id !== departmentId) {
      return forbiddenResponse();
    }

    const supabase = createServiceClient();

    // lazy init: 기본 카테고리가 없으면 생성
    await ensureDefaults(supabase, departmentId);

    const { data, error } = await supabase
      .from("task_categories")
      .select("*")
      .eq("department_id", departmentId)
      .order("sort_order");

    if (error) throw error;

    return NextResponse.json({ categories: data || [] });
  } catch (error) {
    console.error("카테고리 조회 실패:", error);
    return NextResponse.json({ error: "카테고리 조회에 실패했습니다." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isManagerOrAbove(user.role)) return forbiddenResponse();

    const body = await request.json();
    const { department_id, kind, label, color, sort_order } = body;

    if (!department_id || !kind || !label) {
      return NextResponse.json({ error: "필수 필드가 누락되었습니다." }, { status: 400 });
    }

    // manager는 본인 부서만
    if (user.role !== "super_admin" && user.department_id !== department_id) {
      return forbiddenResponse();
    }

    const supabase = createServiceClient();
    const { data, error } = await supabase
      .from("task_categories")
      .insert({ department_id, kind, label, color: color || "", sort_order: sort_order ?? 0 })
      .select()
      .single();

    if (error) {
      if (error.code === "23505") {
        return NextResponse.json({ error: "이미 존재하는 카테고리입니다." }, { status: 409 });
      }
      throw error;
    }

    return NextResponse.json({ category: data });
  } catch (error) {
    console.error("카테고리 생성 실패:", error);
    return NextResponse.json({ error: "카테고리 생성에 실패했습니다." }, { status: 500 });
  }
}
