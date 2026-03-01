import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * 쿠키에서 로그인한 직원 ID를 추출
 */
export async function getAuthEmployeeId(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get("employee_id")?.value ?? null;
}

/**
 * 인증된 사용자 정보(ID + role + department_id)를 가져옴
 */
export async function getAuthUser(): Promise<{
  employeeId: string;
  role: string;
  department_id: string | null;
} | null> {
  const employeeId = await getAuthEmployeeId();
  if (!employeeId) return null;

  const supabase = createServiceClient();
  const { data } = await supabase
    .from("employees")
    .select("role, department_id")
    .eq("id", employeeId)
    .single();

  if (!data) return null;

  return {
    employeeId,
    role: data.role as string,
    department_id: data.department_id as string | null,
  };
}

/** 401 미인증 응답 */
export function unauthorizedResponse() {
  return NextResponse.json(
    { error: "로그인이 필요합니다." },
    { status: 401 }
  );
}

/** 403 권한 없음 응답 */
export function forbiddenResponse(message = "권한이 없습니다.") {
  return NextResponse.json(
    { error: message },
    { status: 403 }
  );
}

/** super_admin인지 확인 */
export function isSuperAdmin(role: string): boolean {
  return role === "super_admin";
}

/** manager 이상인지 확인 */
export function isManagerOrAbove(role: string): boolean {
  return role === "manager" || role === "super_admin";
}
