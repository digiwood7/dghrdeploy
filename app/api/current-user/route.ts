import { NextResponse } from "next/server";
import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";

export async function GET() {
  try {
    const cookieStore = await cookies();
    const employeeId = cookieStore.get("employee_id")?.value;

    if (!employeeId) {
      return NextResponse.json({ id: null, name: null, role: null, userType: null }, { status: 200 });
    }

    const supabase = createServiceClient();

    const { data: currentEmployee, error } = await supabase
      .from("employees")
      .select("id, name, role, department_id, position, employee_number")
      .eq("id", employeeId)
      .single();

    if (error || !currentEmployee) {
      return NextResponse.json({ id: null, name: null, role: null, userType: null }, { status: 200 });
    }

    // 부서명 조회
    let department_name = "";
    if (currentEmployee.department_id) {
      const { data: dept } = await supabase
        .from("departments")
        .select("name")
        .eq("id", currentEmployee.department_id)
        .single();
      department_name = dept?.name || "";
    }

    return NextResponse.json({
      id: currentEmployee.id,
      name: currentEmployee.name,
      role: currentEmployee.role,
      userType: "employee",
      department_id: currentEmployee.department_id,
      department_name,
      position: currentEmployee.position || "",
      employee_number: currentEmployee.employee_number || "",
    }, { status: 200 });
  } catch (error) {
    console.error("Failed to fetch current user:", error);
    return NextResponse.json({ id: null, name: null, role: null, userType: null }, { status: 200 });
  }
}
