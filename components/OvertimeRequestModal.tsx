"use client";

import { useState, useEffect, useMemo } from "react";
import { X } from "lucide-react";
import type { OvertimeRequest } from "@/types/overtime";
import type { Employee } from "@/types/employee";

interface OvertimeRequestModalProps {
  request: OvertimeRequest | null;
  employees: Employee[];
  currentUserId: string;
  currentUserRole: "user" | "manager" | "super_admin";
  onClose: () => void;
  onSave: (request: Omit<OvertimeRequest, "id">) => Promise<void> | void;
  isSubmitting?: boolean;
}

// 30분 단위 시간 옵션 생성
const TIME_OPTIONS = (() => {
  const options: string[] = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += 30) {
      const h = hour.toString().padStart(2, "0");
      const m = minute.toString().padStart(2, "0");
      options.push(`${h}:${m}`);
    }
  }
  return options;
})();

// HH:MM:SS 형식을 HH:MM 형식으로 변환
const formatTimeToHHMM = (time: string | null | undefined): string => {
  if (!time) return "";
  return time.substring(0, 5);
};

export default function OvertimeRequestModal({
  request,
  employees,
  currentUserId,
  currentUserRole,
  onClose,
  onSave,
  isSubmitting: externalIsSubmitting,
}: OvertimeRequestModalProps) {
  const [userId, setUserId] = useState("");
  const [date, setDate] = useState("");
  const [startTime, setStartTime] = useState("18:00");
  const [endTime, setEndTime] = useState("20:00");
  const [reason, setReason] = useState("");
  const [status, setStatus] = useState<"승인요청" | "승인" | "반려">("승인요청");
  const [attendanceClockOut, setAttendanceClockOut] = useState<string | null>(null);
  const [isLoadingAttendance, setIsLoadingAttendance] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const submitting = externalIsSubmitting ?? isSubmitting;

  // 모달 열릴 때 배경 스크롤 방지
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  useEffect(() => {
    if (request) {
      // 기존 연장근로 신청 수정 시
      setUserId(request.user_id);
      setDate(request.date);
      setStartTime(formatTimeToHHMM(request.start_time));
      setEndTime(formatTimeToHHMM(request.end_time));
      setReason(request.reason);
      // 반려된 건 수정 시 재신청으로 상태 변경, 그 외는 유지
      if (request.status === "반려") {
        setStatus("승인요청");
      } else {
        setStatus(request.status as "승인요청" | "승인" | "반려");
      }
    } else {
      // 새 연장근로 신청 시
      if (currentUserRole === "super_admin") {
        // 총괄책임자는 첫 번째 직원 선택 (콤보박스 활성화)
        setUserId(employees[0]?.id || "");
      } else {
        // 일반 사용자/관리자는 현재 로그인한 사용자로 고정
        setUserId(currentUserId);
      }
      // 오늘 날짜를 기본값으로 설정
      const today = new Date();
      const todayStr = today.toISOString().split("T")[0];
      setDate(todayStr);
      setStartTime("18:00");
      setEndTime("20:00");
      setReason("");
      setStatus("승인요청");
    }
  }, [request, employees, currentUserId, currentUserRole]);

  // 선택한 날짜의 퇴근 시간 조회 (과거 날짜인 경우)
  useEffect(() => {
    const fetchAttendanceForDate = async () => {
      if (!date || !userId) {
        setAttendanceClockOut(null);
        return;
      }

      // 오늘 날짜 가져오기
      const today = new Date();
      const todayStr = today.toISOString().split("T")[0];

      // 오늘 또는 미래 날짜는 퇴근 시간 체크 불필요
      if (date >= todayStr) {
        setAttendanceClockOut(null);
        return;
      }

      // 과거 날짜인 경우 퇴근 시간 조회
      setIsLoadingAttendance(true);
      try {
        const response = await fetch(`/api/attendance?user_id=${userId}&date=${date}`);
        const data = await response.json();

        if (data.log && data.log.clock_out) {
          // HH:MM 형식으로 변환
          setAttendanceClockOut(data.log.clock_out.substring(0, 5));
        } else {
          setAttendanceClockOut(null);
        }
      } catch (error) {
        console.error("퇴근 시간 조회 실패:", error);
        setAttendanceClockOut(null);
      } finally {
        setIsLoadingAttendance(false);
      }
    };

    fetchAttendanceForDate();
  }, [date, userId]);

  // 선택된 직원의 휴게시간 정보
  const selectedEmployee = useMemo(() => {
    return employees.find(emp => emp.id === userId);
  }, [employees, userId]);

  // 연장근로 시간 계산 (휴게시간 차감)
  const calculatedHours = useMemo(() => {
    if (!startTime || !endTime) return 0;
    const [startHour, startMin] = startTime.split(":").map(Number);
    const [endHour, endMin] = endTime.split(":").map(Number);
    const startMinutes = startHour * 60 + startMin;
    const endMinutes = endHour * 60 + endMin;
    let diff = endMinutes - startMinutes;
    if (diff < 0) diff += 24 * 60; // 자정을 넘긴 경우

    // 휴게시간이 연장근로 시간 범위와 겹치면 차감
    if (selectedEmployee?.break_start_time && selectedEmployee?.break_end_time) {
      const breakStartParts = selectedEmployee.break_start_time.split(":").map(Number);
      const breakEndParts = selectedEmployee.break_end_time.split(":").map(Number);
      const breakStart = breakStartParts[0] * 60 + breakStartParts[1];
      const breakEnd = breakEndParts[0] * 60 + breakEndParts[1];

      // 겹치는 구간 계산
      const overlapStart = Math.max(startMinutes, breakStart);
      const overlapEnd = Math.min(endMinutes, breakEnd);
      if (overlapStart < overlapEnd) {
        diff -= (overlapEnd - overlapStart);
      }
    }

    return Math.floor(diff / 30) * 0.5; // 0.5시간 단위 내림
  }, [startTime, endTime, selectedEmployee]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (submitting) return;

    if (!userId) {
      alert("신청자를 선택해주세요.");
      return;
    }

    if (!date) {
      alert("날짜를 입력해주세요.");
      return;
    }

    if (!startTime) {
      alert("시작 시간을 선택해주세요.");
      return;
    }

    if (!endTime) {
      alert("종료 시간을 선택해주세요.");
      return;
    }

    if (calculatedHours <= 0) {
      alert("종료 시간은 시작 시간 이후여야 합니다.");
      return;
    }

    if (!reason.trim()) {
      alert("사유를 입력해주세요.");
      return;
    }

    // 과거 날짜인 경우 퇴근 시간과 종료 시간 비교 (총괄책임자는 제외)
    if (currentUserRole !== "super_admin") {
      const today = new Date();
      const todayStr = today.toISOString().split("T")[0];

      if (date < todayStr) {
        if (!attendanceClockOut) {
          alert("해당 날짜의 퇴근 기록이 없습니다.");
          return;
        }

        // 연장근로 종료 시간이 실제 퇴근 시간보다 늦은 경우 경고
        if (endTime > attendanceClockOut) {
          alert(`연장근로 종료시간이 실제 퇴근시간을 초과합니다. (실제 퇴근시간: ${attendanceClockOut}, 연장근로 종료시간: ${endTime})`);
          return;
        }
      }
    }

    setIsSubmitting(true);
    try {
      await onSave({
        user_id: userId,
        date,
        start_time: startTime,
        end_time: endTime,
        hours: calculatedHours,
        reason: reason.trim(),
        status,
      });
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4 overflow-hidden">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md max-h-[90vh] flex flex-col">
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200 flex-shrink-0">
          <h2 className="text-lg font-bold text-gray-800">
            {request ? "연장근로 신청 수정" : "연장근로 신청"}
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
              연장근로 날짜 <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                시작 시간 <span className="text-red-500">*</span>
              </label>
              <select
                value={startTime}
                onChange={(e) => setStartTime(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {TIME_OPTIONS.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                종료 시간 <span className="text-red-500">*</span>
              </label>
              <select
                value={endTime}
                onChange={(e) => setEndTime(e.target.value)}
                className="w-full px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                {TIME_OPTIONS.map((time) => (
                  <option key={time} value={time}>
                    {time}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {/* 연장근로 시간 표시 */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <div className="flex items-center justify-between">
              <span className="text-sm text-blue-700">연장근로 시간</span>
              <span className="text-lg font-bold text-blue-600">{calculatedHours}시간</span>
            </div>
            {selectedEmployee?.break_start_time && selectedEmployee?.break_end_time && (() => {
              const [sh, sm] = startTime.split(":").map(Number);
              const [eh, em] = endTime.split(":").map(Number);
              const s = sh * 60 + sm;
              const e = eh * 60 + em;
              const bp = selectedEmployee.break_start_time!.split(":").map(Number);
              const be = selectedEmployee.break_end_time!.split(":").map(Number);
              const bs = bp[0] * 60 + bp[1];
              const bend = be[0] * 60 + be[1];
              const os = Math.max(s, bs);
              const oe = Math.min(e, bend);
              if (os < oe) {
                return (
                  <p className="text-xs text-blue-600 mt-1">
                    휴게시간 {selectedEmployee.break_start_time!.substring(0, 5)}~{selectedEmployee.break_end_time!.substring(0, 5)} 차감됨
                  </p>
                );
              }
              return null;
            })()}
          </div>

          {/* 과거 날짜 퇴근 시간 안내 (총괄책임자 제외) */}
          {currentUserRole !== "super_admin" && date && (() => {
            const today = new Date();
            const todayStr = today.toISOString().split("T")[0];
            return date < todayStr;
          })() && (
            <div className={`rounded-lg p-3 text-sm ${
              isLoadingAttendance
                ? "bg-gray-50 border border-gray-200"
                : attendanceClockOut
                  ? endTime > attendanceClockOut
                    ? "bg-yellow-50 border border-yellow-200"
                    : "bg-green-50 border border-green-200"
                  : "bg-red-50 border border-red-200"
            }`}>
              {isLoadingAttendance ? (
                <span className="text-gray-600">퇴근 기록 확인 중...</span>
              ) : attendanceClockOut ? (
                <div className="flex items-center justify-between">
                  <span className={endTime > attendanceClockOut ? "text-yellow-700" : "text-green-700"}>
                    실제 퇴근시간: {attendanceClockOut}
                  </span>
                  {endTime > attendanceClockOut && (
                    <span className="text-yellow-700 font-medium">
                      ⚠️ 퇴근시간 초과
                    </span>
                  )}
                </div>
              ) : (
                <span className="text-red-600">해당 날짜의 퇴근 기록이 없습니다.</span>
              )}
            </div>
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
              placeholder="연장근로 사유를 입력해주세요"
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
              disabled={submitting}
              className="flex-1 px-3 py-2 text-sm text-white rounded-lg hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
              style={{ backgroundColor: "var(--color-digiwood-green)" }}
            >
              {submitting ? "처리중..." : request ? "수정" : "신청"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
