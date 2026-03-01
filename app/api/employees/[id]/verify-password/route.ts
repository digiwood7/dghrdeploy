import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifyPassword, isHashedPassword } from "@/lib/auth/password";
import { getAuthEmployeeId, unauthorizedResponse } from "@/lib/api/auth";

export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const employeeId = await getAuthEmployeeId();
    if (!employeeId) return unauthorizedResponse();

    const { password } = await request.json();
    if (!password) {
      return NextResponse.json({ valid: false }, { status: 400 });
    }

    const supabase = createServiceClient();
    const { data: employee, error } = await supabase
      .from("employees")
      .select("password")
      .eq("id", id)
      .single();

    if (error || !employee) {
      return NextResponse.json({ valid: false }, { status: 404 });
    }

    let isValid = false;
    if (isHashedPassword(employee.password)) {
      isValid = await verifyPassword(password, employee.password);
    } else {
      isValid = employee.password === password;
    }

    return NextResponse.json({ valid: isValid });
  } catch {
    return NextResponse.json({ valid: false }, { status: 500 });
  }
}
