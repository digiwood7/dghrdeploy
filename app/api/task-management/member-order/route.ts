import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isManagerOrAbove } from "@/lib/api/auth";

export async function GET(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();

    const { searchParams } = new URL(request.url);
    const departmentId = searchParams.get("department_id");

    if (!departmentId) {
      return NextResponse.json({ error: "department_id가 필요합니다." }, { status: 400 });
    }

    if (user.role !== "super_admin" && user.department_id !== departmentId) {
      return forbiddenResponse();
    }

    const supabase = createServiceClient();

    // 해당 부서의 직원 목록
    const { data: employees } = await supabase
      .from("employees")
      .select("id, name, position")
      .eq("department_id", departmentId)
      .order("name");

    if (!employees || employees.length === 0) {
      return NextResponse.json({ members: [] });
    }

    // 멤버 순서 조회
    const { data: orders } = await supabase
      .from("task_member_orders")
      .select("employee_id, sort_order")
      .eq("department_id", departmentId);

    const orderMap = new Map<string, number>();
    (orders || []).forEach((o: { employee_id: string; sort_order: number }) => {
      orderMap.set(o.employee_id, o.sort_order);
    });

    // 순서가 없는 직원은 이름순으로 뒤에 배치
    const members = employees.map((e: { id: string; name: string; position: string }) => ({
      employee_id: e.id,
      employee_name: e.name,
      employee_position: e.position || "",
      sort_order: orderMap.get(e.id) ?? 999,
    }));

    members.sort((a: { sort_order: number }, b: { sort_order: number }) => a.sort_order - b.sort_order);

    return NextResponse.json({ members });
  } catch (error) {
    console.error("멤버 순서 조회 실패:", error);
    return NextResponse.json({ error: "멤버 순서 조회에 실패했습니다." }, { status: 500 });
  }
}

export async function PUT(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isManagerOrAbove(user.role)) return forbiddenResponse();

    const body = await request.json();
    const { department_id, employee_ids } = body as {
      department_id: string;
      employee_ids: string[];
    };

    if (!department_id || !employee_ids) {
      return NextResponse.json({ error: "필수 필드가 누락되었습니다." }, { status: 400 });
    }

    if (user.role !== "super_admin" && user.department_id !== department_id) {
      return forbiddenResponse();
    }

    const supabase = createServiceClient();

    // 기존 순서 삭제 후 새로 삽입
    await supabase.from("task_member_orders").delete().eq("department_id", department_id);

    if (employee_ids.length > 0) {
      const inserts = employee_ids.map((empId: string, i: number) => ({
        department_id,
        employee_id: empId,
        sort_order: i,
      }));

      const { error } = await supabase.from("task_member_orders").insert(inserts);
      if (error) throw error;
    }

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("멤버 순서 변경 실패:", error);
    return NextResponse.json({ error: "멤버 순서 변경에 실패했습니다." }, { status: 500 });
  }
}
