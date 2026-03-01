"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";

interface ChangePasswordModalProps {
  onClose: () => void;
  onSave: (currentPassword: string, newPassword: string) => void;
  isNewEmployee?: boolean;
  employeeId?: string; // 기존 직원의 ID (서버 검증용)
}

export default function ChangePasswordModal({
  onClose,
  onSave,
  isNewEmployee = false,
  employeeId,
}: ChangePasswordModalProps) {
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [fieldsEnabled, setFieldsEnabled] = useState(false);
  const [isVerifying, setIsVerifying] = useState(false);

  // 2단계: 시간차 활성화 (크롬 자동완성 타이밍 놓치게 만들기)
  useEffect(() => {
    const timer = setTimeout(() => {
      setFieldsEnabled(true);
    }, 600);
    return () => clearTimeout(timer);
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!isNewEmployee && !currentPassword.trim()) {
      alert("현재 비밀번호를 입력해주세요.");
      return;
    }

    // 기존 직원인 경우 서버에서 현재 비밀번호 검증
    if (!isNewEmployee && employeeId) {
      setIsVerifying(true);
      try {
        const res = await fetch(`/api/employees/${employeeId}/verify-password`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ password: currentPassword.trim() }),
        });
        const { valid } = await res.json();
        if (!valid) {
          alert("현재 비밀번호가 맞지 않습니다.");
          return;
        }
      } catch {
        alert("비밀번호 확인 중 오류가 발생했습니다.");
        return;
      } finally {
        setIsVerifying(false);
      }
    }

    if (!newPassword.trim()) {
      alert("새 비밀번호를 입력해주세요.");
      return;
    }

    if (newPassword !== confirmPassword) {
      alert("새 비밀번호가 일치하지 않습니다.");
      return;
    }

    if (newPassword.length < 4) {
      alert("비밀번호는 최소 4자 이상이어야 합니다.");
      return;
    }

    onSave(currentPassword, newPassword);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60]">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md mx-4">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-800">
            {isNewEmployee ? "비밀번호 설정" : "비밀번호 변경"}
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition"
          >
            <X size={20} className="text-gray-600" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6" autoComplete="off">
          {/* 1단계: 미끼(Decoy) 필드 - 브라우저만 인식, 사용자는 못 봄 */}
          <input
            type="email"
            name="decoy_email"
            autoComplete="username"
            tabIndex={-1}
            style={{
              opacity: 0,
              position: "absolute",
              zIndex: -1,
              width: "1px",
              height: "1px",
            }}
          />
          <input
            type="password"
            name="decoy_password"
            autoComplete="current-password"
            tabIndex={-1}
            style={{
              opacity: 0,
              position: "absolute",
              zIndex: -1,
              width: "1px",
              height: "1px",
            }}
          />

          <div className="space-y-4">
            {!isNewEmployee && (
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-2">
                  현재 비밀번호 <span className="text-red-500">*</span>
                </label>
                <input
                  type="password"
                  // 3단계: 랜덤 속성 사용
                  id="current_pwd_input_field"
                  name="current_pwd_input_field"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  placeholder="현재 비밀번호"
                  autoComplete="new-password"
                  readOnly={!fieldsEnabled}
                  disabled={!fieldsEnabled}
                  data-lpignore="true"
                  data-1p-ignore="true"
                  data-form-type="other"
                />
              </div>
            )}

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                새 비밀번호 <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                // 3단계: 랜덤 속성 사용
                id="new_pwd_input_field"
                name="new_pwd_input_field"
                value={newPassword}
                onChange={(e) => setNewPassword(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="새 비밀번호 (최소 4자)"
                autoComplete="new-password"
                readOnly={!fieldsEnabled}
                disabled={!fieldsEnabled}
                data-lpignore="true"
                data-1p-ignore="true"
                data-form-type="other"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                새 비밀번호 확인 <span className="text-red-500">*</span>
              </label>
              <input
                type="password"
                // 3단계: 랜덤 속성 사용
                id="confirm_pwd_input_field"
                name="confirm_pwd_input_field"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="새 비밀번호 확인"
                autoComplete="new-password"
                readOnly={!fieldsEnabled}
                disabled={!fieldsEnabled}
                data-lpignore="true"
                data-1p-ignore="true"
                data-form-type="other"
              />
            </div>
          </div>

          <div className="flex gap-3 pt-6 mt-6 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={isVerifying}
              className="flex-1 px-4 py-2 text-white rounded-lg hover:opacity-90 transition disabled:opacity-50"
              style={{ backgroundColor: "var(--color-digiwood-green)" }}
            >
              {isVerifying ? "확인 중..." : isNewEmployee ? "설정" : "변경"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
