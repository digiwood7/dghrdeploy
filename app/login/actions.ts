"use server";

import { createServiceClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import {
  hashPassword,
  verifyPassword,
  isHashedPassword,
} from "@/lib/auth/password";

export async function login(formData: FormData) {
  const supabase = createServiceClient();

  // form 데이터에서 이메일과 비밀번호 추출
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;

  // 1. employees 테이블에서 이메일로 직원 조회
  const { data: employee, error } = await supabase
    .from("employees")
    .select("*")
    .eq("email", email)
    .single();

  // 직원이 있으면 직원 로그인 처리
  if (employee && !error) {
    // 비밀번호 검증 (점진적 마이그레이션)
    let isValidPassword = false;

    if (isHashedPassword(employee.password)) {
      // 해시된 비밀번호: bcrypt로 비교
      isValidPassword = await verifyPassword(password, employee.password);
    } else {
      // 평문 비밀번호: 직접 비교
      isValidPassword = employee.password === password;

      // 평문이 맞으면 해시로 마이그레이션
      if (isValidPassword) {
        const hashedPassword = await hashPassword(password);
        await supabase
          .from("employees")
          .update({ password: hashedPassword })
          .eq("id", employee.id);
        console.log(`[보안] 직원 ${employee.email}의 비밀번호가 해시로 마이그레이션되었습니다.`);
      }
    }

    if (!isValidPassword) {
      return { error: "이메일 또는 비밀번호가 일치하지 않습니다." };
    }

    // 직원 로그인 성공 시 세션 쿠키 저장
    const cookieStore = await cookies();
    cookieStore.set("employee_id", employee.id, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7, // 7일
      path: "/",
    });

    cookieStore.set("employee_email", employee.email || "", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    cookieStore.set("employee_role", employee.role, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    cookieStore.set("user_type", "employee", {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      maxAge: 60 * 60 * 24 * 7,
      path: "/",
    });

    // 로그인 성공
    return { success: true, userType: "employee" };
  }

  // 직원을 찾을 수 없음
  return { error: "이메일 또는 비밀번호가 일치하지 않습니다." };
}

export async function logout() {
  const cookieStore = await cookies();

  // 세션 쿠키 삭제
  cookieStore.delete("employee_id");
  cookieStore.delete("employee_email");
  cookieStore.delete("employee_role");
  cookieStore.delete("user_type");

  redirect("/");
}
