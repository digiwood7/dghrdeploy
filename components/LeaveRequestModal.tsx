"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";
import type { LeaveRequest } from "@/types/leave";
import type { Employee } from "@/types/employee";

interface LeaveRequestModalProps {
  request: LeaveRequest | null;
  employees: Employee[];
  currentUserId: string;
  currentUserRole: "user" | "manager" | "super_admin";
  onClose: () => void;
  onSave: (request: Omit<LeaveRequest, "id">) => void;
}

export default function LeaveRequestModal({
  request,
  employees,
  currentUserId,
  currentUserRole,
  onClose,
  onSave,
}: LeaveRequestModalProps) {
  const [userId, setUserId] = useState("");
  const [type, setType] = useState<"연차" | "반차" | "병가">("연차");
  const [startDate, setStartDate] = useState("");
  const [endDate, setEndDate] = useState("");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"승인요청" | "승인" | "반려">("승인요청");
  const [dateError, setDateError] = useState("");

  // 모달 열릴 때 배경 스크롤 방지
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  useEffect(() => {
    if (request) {
      // 기존 휴가 신청 수정 시
      setUserId(request.user_id);
      setType(request.type);
      setStartDate(request.start_date);
      setEndDate(request.end_date);
      setReason(request.reason);
      // 반려된 건 수정 시 재신청으로 상태 변경, 그 외는 유지
      if (request.status === "반려") {
        setStatus("승인요청");
      } else {
        setStatus(request.status as "승인요청" | "승인" | "반려");
      }
    } else {
      // 새 휴가 신청 시
      if (currentUserRole === "super_admin") {
        // 총괄책임자는 첫 번째 직원 선택 (콤보박스 활성화)
        setUserId(employees[0]?.id || "");
      } else {
        // 일반 사용자/관리자는 현재 로그인한 사용자로 고정
        setUserId(currentUserId);
      }
      setType("연차");
      setStartDate("");
      setEndDate("");
      setReason("");
      setStatus("승인요청");
    }
  }, [request, employees, currentUserId, currentUserRole]);

  // 시작일 변경 시 종료일 자동 설정
  const handleStartDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newStartDate = e.target.value;
    setStartDate(newStartDate);

    // 새로운 시작일로 종료일도 자동 설정
    if (newStartDate) {
      setEndDate(newStartDate);
      setDateError("");
    }
  };

  // 종료일 변경 시 유효성 검사
  const handleEndDateChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newEndDate = e.target.value;
    setEndDate(newEndDate);

    // 시작일과 종료일 비교
    if (startDate && newEndDate) {
      if (startDate > newEndDate) {
        setDateError("날짜를 수정하십시오");
      } else {
        setDateError("");
      }
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!userId) {
      alert("신청자를 선택해주세요.");
      return;
    }

    if (!startDate) {
      alert("시작일을 입력해주세요.");
      return;
    }

    if (!endDate) {
      alert("종료일을 입력해주세요.");
      return;
    }

    if (startDate > endDate) {
      setDateError("날짜를 수정하십시오");
      return;
    }

    if (!reason.trim()) {
      alert("사유를 입력해주세요.");
      return;
    }

    // 날짜 차이 계산해서 days_count 계산
    // 반차는 0.5일, 연차/병가는 날짜 차이로 계산
    let daysCount: number;
    if (type === "반차") {
      daysCount = 0.5;
    } else {
      const start = new Date(startDate);
      const end = new Date(endDate);
      daysCount = Math.floor((end.getTime() - start.getTime()) / (1000 * 60 * 60 * 24)) + 1;
    }

    onSave({
      user_id: userId,
      type,
      start_date: startDate,
      end_date: endDate,
      reason: reason.trim(),
      status,
      days_count: daysCount,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4 overflow-hidden">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 flex-shrink-0">
          <h2 className="text-lg font-bold text-gray-800">
            {request ? "휴가 신청 수정" : "휴가 신청"}
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition"
          >
            <X size={18} className="text-gray-600" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="px-4 py-3 space-y-3 overflow-y-auto flex-1">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              신청자 <span className="text-red-500">*</span>
            </label>
            {currentUserRole === "super_admin" ? (
              <select
                value={userId}
                onChange={(e) => setUserId(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">신청자 선택</option>
                {employees.map((emp) => (
                  <option key={emp.id} value={emp.id}>
                    {emp.name} ({emp.employee_number})
                  </option>
                ))}
              </select>
            ) : (
              <div className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-gray-100 text-gray-700">
                {employees.find(emp => emp.id === currentUserId)?.name || "로딩 중..."}
                {employees.find(emp => emp.id === currentUserId)?.employee_number &&
                  ` (${employees.find(emp => emp.id === currentUserId)?.employee_number})`}
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              휴가 유형 <span className="text-red-500">*</span>
            </label>
            <select
              value={type}
              onChange={(e) => setType(e.target.value as "연차" | "반차" | "병가")}
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="연차">연차</option>
              <option value="반차">반차</option>
              <option value="병가">병가</option>
            </select>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                시작일 <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={startDate}
                onChange={handleStartDateChange}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                종료일 <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={endDate}
                onChange={handleEndDateChange}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>
          </div>
          {dateError && (
            <p className="text-red-500 text-xs -mt-2">{dateError}</p>
          )}

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-1">
              사유 <span className="text-red-500">*</span>
            </label>
            <textarea
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              rows={2}
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="휴가 사유를 입력해주세요"
            />
          </div>

          {currentUserRole === "super_admin" && (
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                상태 <span className="text-red-500">*</span>
              </label>
              <select
                value={status}
                onChange={(e) => setStatus(e.target.value as "승인요청" | "승인" | "반려")}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="승인요청">승인요청</option>
                <option value="승인">승인</option>
                <option value="반려">반려</option>
              </select>
            </div>
          )}

          <div className="flex gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-3 py-2 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={dateError !== ""}
              className="flex-1 px-3 py-2 text-sm text-white rounded-lg hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
              style={{
                backgroundColor: dateError !== "" ? "#ccc" : "var(--color-digiwood-green)"
              }}
            >
              {request ? "수정" : "신청"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
