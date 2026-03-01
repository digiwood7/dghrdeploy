import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isManagerOrAbove } from "@/lib/api/auth";

export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isManagerOrAbove(user.role)) return forbiddenResponse();

    const { id } = await params;
    const body = await request.json();

    const supabase = createServiceClient();

    // 카테고리 조회하여 부서 권한 확인
    const { data: cat } = await supabase
      .from("task_categories")
      .select("department_id")
      .eq("id", id)
      .single();

    if (!cat) {
      return NextResponse.json({ error: "카테고리를 찾을 수 없습니다." }, { status: 404 });
    }

    if (user.role !== "super_admin" && user.department_id !== cat.department_id) {
      return forbiddenResponse();
    }

    const updates: Record<string, unknown> = {};
    if (body.label !== undefined) updates.label = body.label;
    if (body.color !== undefined) updates.color = body.color;
    if (body.sort_order !== undefined) updates.sort_order = body.sort_order;

    const { data, error } = await supabase
      .from("task_categories")
      .update(updates)
      .eq("id", id)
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
    console.error("카테고리 수정 실패:", error);
    return NextResponse.json({ error: "카테고리 수정에 실패했습니다." }, { status: 500 });
  }
}

export async function DELETE(
  _request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isManagerOrAbove(user.role)) return forbiddenResponse();

    const { id } = await params;
    const supabase = createServiceClient();

    // 카테고리 조회하여 부서 권한 확인
    const { data: cat } = await supabase
      .from("task_categories")
      .select("department_id")
      .eq("id", id)
      .single();

    if (!cat) {
      return NextResponse.json({ error: "카테고리를 찾을 수 없습니다." }, { status: 404 });
    }

    if (user.role !== "super_admin" && user.department_id !== cat.department_id) {
      return forbiddenResponse();
    }

    const { error } = await supabase.from("task_categories").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("카테고리 삭제 실패:", error);
    return NextResponse.json({ error: "카테고리 삭제에 실패했습니다." }, { status: 500 });
  }
}
