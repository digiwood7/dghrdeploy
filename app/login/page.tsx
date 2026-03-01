import { redirect } from "next/navigation";

export default function LoginPage() {
  // 실제 로그인 페이지는 루트(/)에 있으므로 리다이렉트
  redirect("/");
}
