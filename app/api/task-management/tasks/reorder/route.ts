import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse } from "@/lib/api/auth";

export async function PUT(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const body = await request.json();
    const { items } = body as {
      items: { id: string; sort_order: number; assigned_to?: string }[];
    };

    if (!items || !Array.isArray(items) || items.length === 0) {
      return NextResponse.json({ error: "items 배열이 필요합니다." }, { status: 400 });
    }

    const supabase = createServiceClient();

    // 첫 번째 업무로 부서 확인
    const { data: firstTask } = await supabase
      .from("tasks")
      .select("department_id, assigned_to")
      .eq("id", items[0].id)
      .single();

    if (!firstTask) {
      return NextResponse.json({ error: "업무를 찾을 수 없습니다." }, { status: 404 });
    }

    // 권한: user는 본인 업무만, manager+는 부서 전체
    if (user.role === "user") {
      // user는 본인 업무의 순서만 변경 가능
      const { data: userTasks } = await supabase
        .from("tasks")
        .select("id")
        .in("id", items.map((i) => i.id))
        .neq("assigned_to", user.employeeId);

      if (userTasks && userTasks.length > 0) {
        return forbiddenResponse("본인 업무의 순서만 변경할 수 있습니다.");
      }
    } else if (user.role === "manager" && user.department_id !== firstTask.department_id) {
      return forbiddenResponse();
    }

    // 일괄 업데이트
    for (const item of items) {
      const updates: Record<string, unknown> = { sort_order: item.sort_order };
      if (item.assigned_to) updates.assigned_to = item.assigned_to;

      await supabase.from("tasks").update(updates).eq("id", item.id);
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("업무 순서 변경 실패:", error);
    return NextResponse.json({ error: "업무 순서 변경에 실패했습니다." }, { status: 500 });
  }
}
