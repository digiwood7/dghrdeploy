import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/auth/session";
import VacationClient from "./VacationClient";

export default async function VacationPage() {
  // 서버에서 현재 사용자 정보 가져오기
  const currentUser = await getCurrentUser();

  // 로그인하지 않은 경우 로그인 페이지로 리다이렉트
  if (!currentUser) {
    redirect("/");
  }

  return <VacationClient currentUser={currentUser} />;
}
