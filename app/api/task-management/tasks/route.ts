import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse } from "@/lib/api/auth";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const departmentId = searchParams.get("department_id");
    const completed = searchParams.get("completed");

    if (!departmentId) {
      return NextResponse.json({ error: "department_id가 필요합니다." }, { status: 400 });
    }

    // 권한: super_admin은 전체, 나머지는 본인 부서만
    if (user.role !== "super_admin" && user.department_id !== departmentId) {
      return forbiddenResponse();
    }

    const supabase = createServiceClient();

    let query = supabase
      .from("tasks")
      .select("*, employees!tasks_assigned_to_fkey(name, position)")
      .eq("department_id", departmentId);

    if (completed === "true") {
      query = query.not("completed_at", "is", null);
      const from = searchParams.get("from");
      const to = searchParams.get("to");
      if (from) query = query.gte("completed_at", from);
      if (to) query = query.lte("completed_at", to);
      query = query.order("completed_at", { ascending: false });
    } else {
      query = query.is("completed_at", null).order("sort_order");
    }

    const { data, error } = await query;
    if (error) throw error;

    // employees join 결과를 flat하게 변환
    const tasks = (data || []).map((t: Record<string, unknown>) => {
      const emp = t.employees as { name: string; position: string } | null;
      return {
        id: t.id,
        department_id: t.department_id,
        assigned_to: t.assigned_to,
        created_by: t.created_by,
        task_type: t.task_type,
        content: t.content,
        task_status: t.task_status,
        note: t.note,
        sort_order: t.sort_order,
        completed_at: t.completed_at,
        created_at: t.created_at,
        updated_at: t.updated_at,
        employee_name: emp?.name || "",
        employee_position: emp?.position || "",
      };
    });

    return NextResponse.json({ tasks });
  } catch (error) {
    console.error("업무 목록 조회 실패:", error);
    return NextResponse.json({ error: "업무 목록 조회에 실패했습니다." }, { status: 500 });
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const body = await request.json();
    const { department_id, assigned_to, task_type, content, task_status, note, sort_order } = body;

    if (!department_id || !assigned_to) {
      return NextResponse.json({ error: "필수 필드가 누락되었습니다." }, { status: 400 });
    }

    // 권한: user는 본인에게만 추가 가능, manager+는 본인 부서 누구에게나
    if (user.role !== "super_admin" && user.department_id !== department_id) {
      return forbiddenResponse();
    }

    if (user.role === "user" && assigned_to !== user.employeeId) {
      return forbiddenResponse("일반 사용자는 본인에게만 업무를 추가할 수 있습니다.");
    }

    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("tasks")
      .insert({
        department_id,
        assigned_to,
        created_by: user.employeeId,
        task_type: task_type || "주간",
        content: content || "",
        task_status: task_status || "대기",
        note: note || "",
        sort_order: sort_order ?? 0,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ task: data });
  } catch (error) {
    console.error("업무 추가 실패:", error);
    return NextResponse.json({ error: "업무 추가에 실패했습니다." }, { status: 500 });
  }
}
