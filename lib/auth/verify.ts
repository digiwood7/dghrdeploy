import { cookies } from "next/headers";
import { createServiceClient } from "@/lib/supabase/server";

export type VerifiedUser = {
  id: string;
  email: string;
  name: string;
  role: "user" | "manager" | "super_admin";
  department_id: string;
} | null;

/**
 * 쿠키의 employee_id를 기반으로 DB에서 실제 사용자 정보를 조회하여 검증
 * - 쿠키 위조 방지: role은 DB에서 직접 조회
 * - employee_id가 유효하지 않으면 null 반환
 */
export async function verifyUser(): Promise<VerifiedUser> {
  try {
    const cookieStore = await cookies();
    const employeeId = cookieStore.get("employee_id")?.value;

    if (!employeeId) {
      return null;
    }

    // DB에서 실제 사용자 정보 조회 (쿠키의 role을 신뢰하지 않음)
    const supabase = createServiceClient();
    const { data: employee, error } = await supabase
      .from("employees")
      .select("id, email, name, role, department_id")
      .eq("id", employeeId)
      .single();

    if (error || !employee) {
      return null;
    }

    return {
      id: employee.id,
      email: employee.email,
      name: employee.name,
      role: employee.role as "user" | "manager" | "super_admin",
      department_id: employee.department_id,
    };
  } catch {
    return null;
  }
}

/**
 * super_admin 권한 확인
 */
export async function verifySuperAdmin(): Promise<VerifiedUser> {
  const user = await verifyUser();
  if (!user || user.role !== "super_admin") {
    return null;
  }
  return user;
}

/**
 * manager 이상 권한 확인
 */
export async function verifyManager(): Promise<VerifiedUser> {
  const user = await verifyUser();
  if (!user || (user.role !== "manager" && user.role !== "super_admin")) {
    return null;
  }
  return user;
}
