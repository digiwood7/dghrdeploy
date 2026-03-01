"use client";

import { login } from "./login/actions";
import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff } from "lucide-react";

const SAVED_EMAIL_KEY = "dghr_saved_email";
// 기존 키 (마이그레이션용) - 보안 취약점으로 비밀번호 저장 제거됨
const OLD_CREDENTIALS_KEY = "dghr_saved_credentials";

export default function LoginPage() {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(false);

  // 저장된 이메일 불러오기 (비밀번호는 더 이상 저장하지 않음)
  useEffect(() => {
    try {
      // 기존 저장된 credentials 삭제 (보안 마이그레이션)
      const oldSaved = localStorage.getItem(OLD_CREDENTIALS_KEY);
      if (oldSaved) {
        // 기존 데이터에서 이메일만 추출하여 새 키로 저장
        const { email: savedEmail } = JSON.parse(oldSaved);
        if (savedEmail) {
          localStorage.setItem(SAVED_EMAIL_KEY, savedEmail);
        }
        // 기존 데이터 삭제 (비밀번호 포함되어 있으므로)
        localStorage.removeItem(OLD_CREDENTIALS_KEY);
        console.log("[보안] 기존 저장된 비밀번호가 삭제되었습니다.");
      }

      // 새로운 방식: 이메일만 불러오기
      const savedEmail = localStorage.getItem(SAVED_EMAIL_KEY);
      if (savedEmail) {
        setEmail(savedEmail);
        setRememberMe(true);
      }
    } catch (e) {
      console.error("저장된 로그인 정보 불러오기 실패:", e);
    }
  }, []);

  async function handleSubmit(formData: FormData) {
    try {
      setError(null);
      setIsLoading(true);

      // 이메일만 저장 (비밀번호는 보안상 저장하지 않음)
      if (rememberMe) {
        localStorage.setItem(SAVED_EMAIL_KEY, email);
      } else {
        localStorage.removeItem(SAVED_EMAIL_KEY);
      }

      const result = await login(formData);
      if (result?.error) {
        setError(result.error);
        setIsLoading(false);
      } else if (result?.success) {
        router.replace("/dashboard");
      }
    } catch (err) {
      setError("로그인 중 오류가 발생했습니다.");
      setIsLoading(false);
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4" style={{ backgroundColor: 'var(--color-digiwood-green)' }}>
      <div className="w-full max-w-md">
        <div className="bg-white rounded-xl shadow-lg p-8">
          {/* 로고 & 헤더 */}
          <div className="text-center mb-8">
            <div className="text-6xl mb-4">🏢</div>
            <h1 className="text-3xl font-bold mb-2" style={{ color: 'var(--color-digiwood-blue)' }}>
              인사관리 시스템
            </h1>
            <p className="text-gray-500">관리자 로그인</p>
          </div>

          {/* 에러 메시지 */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-md">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {/* 로그인 폼 */}
          <form action={handleSubmit} className="space-y-4">
            {/* 이메일 입력 */}
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
                이메일
              </label>
              <input
                id="email"
                name="email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="admin@example.com"
                required
                className="w-full px-4 py-2 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 transition"
                style={{ '--tw-ring-color': 'var(--color-digiwood-blue)' } as React.CSSProperties}
              />
            </div>

            {/* 비밀번호 입력 */}
            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
                비밀번호
              </label>
              <div className="relative">
                <input
                  id="password"
                  name="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  required
                  className="w-full px-4 py-2 pr-12 border border-slate-300 rounded-lg focus:outline-none focus:ring-2 transition"
                  style={{ '--tw-ring-color': 'var(--color-digiwood-blue)' } as React.CSSProperties}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-700 transition"
                >
                  {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
                </button>
              </div>
            </div>

            {/* 이메일 저장 체크박스 */}
            <div className="flex items-center">
              <input
                id="rememberMe"
                type="checkbox"
                checked={rememberMe}
                onChange={(e) => setRememberMe(e.target.checked)}
                className="w-4 h-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
              />
              <label htmlFor="rememberMe" className="ml-2 text-sm text-slate-600 cursor-pointer select-none">
                이메일 저장
              </label>
            </div>

            {/* 로그인 버튼 */}
            <button
              type="submit"
              disabled={isLoading}
              className="w-full hover:opacity-90 active:scale-95 disabled:bg-slate-400 disabled:cursor-not-allowed text-white font-medium py-3 rounded-lg transition-all duration-200 mt-6"
              style={{ backgroundColor: isLoading ? '#94a3b8' : 'var(--color-digiwood-green)' }}
            >
              {isLoading ? "로그인 중..." : "로그인"}
            </button>
          </form>

          {/* 바닥글 */}
          <p className="text-center text-sm text-slate-600 mt-6">
            계정이 없으신가요?{" "}
            <a href="#" className="font-medium hover:underline" style={{ color: 'var(--color-digiwood-blue)' }}>
              관리자에게 문의
            </a>
          </p>
        </div>

        {/* 추가 정보 */}
        <p className="text-center text-xs text-white mt-4">
          보안 통지: 이 시스템은 승인된 사용자만 접근 가능합니다.
        </p>
      </div>
    </div>
  );
}