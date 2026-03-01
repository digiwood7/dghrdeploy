import { cookies } from "next/headers";

export async function getCurrentUser() {
  const cookieStore = await cookies();

  const employeeId = cookieStore.get("employee_id")?.value;
  const employeeEmail = cookieStore.get("employee_email")?.value;
  const employeeRole = cookieStore.get("employee_role")?.value as "user" | "manager" | "super_admin" | undefined;

  if (!employeeId || !employeeRole) {
    return null;
  }

  return {
    id: employeeId,
    email: employeeEmail || "",
    role: employeeRole,
  };
}

export function getCurrentUserClient() {
  // 클라이언트에서는 쿠키를 직접 읽을 수 없으므로
  // 서버 컴포넌트나 API를 통해 전달받아야 합니다
  if (typeof window === "undefined") {
    return null;
  }

  // 임시로 localStorage 사용 (실제로는 서버에서 전달받아야 함)
  const employeeId = localStorage.getItem("employee_id");
  const employeeRole = localStorage.getItem("employee_role") as "user" | "manager" | "super_admin" | null;

  if (!employeeId || !employeeRole) {
    return null;
  }

  return {
    id: employeeId,
    role: employeeRole,
  };
}
