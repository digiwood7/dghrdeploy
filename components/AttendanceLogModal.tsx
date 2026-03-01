"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";
import type { AttendanceLog } from "@/types/attendance";
import type { Employee } from "@/types/employee";
import type { Workplace } from "@/types/workplace";

interface AttendanceLogModalProps {
  log: AttendanceLog | null;
  employees: Employee[];
  workplaces: Workplace[];
  onClose: () => void;
  onSave: (log: Omit<AttendanceLog, "id">) => void;
}

export default function AttendanceLogModal({
  log,
  employees,
  workplaces,
  onClose,
  onSave,
}: AttendanceLogModalProps) {
  const [userId, setUserId] = useState("");
  const [date, setDate] = useState("");
  const [clockIn, setClockIn] = useState("");
  const [clockOut, setClockOut] = useState("");
  const [status, setStatus] = useState<"정상" | "지각" | "결근" | "휴가">("정상");
  const [checkInLocationId, setCheckInLocationId] = useState("");

  useEffect(() => {
    if (log) {
      setUserId(log.user_id);
      setDate(log.date);
      setClockIn(log.clock_in || "");
      setClockOut(log.clock_out || "");
      setStatus(log.status);
      setCheckInLocationId(log.check_in_location_id || "");
    } else {
      setUserId(employees[0]?.id || "");
      setDate("");
      setClockIn("");
      setClockOut("");
      setStatus("정상");
      setCheckInLocationId("");
    }
  }, [log, employees]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!userId) {
      alert("직원을 선택해주세요.");
      return;
    }

    if (!date) {
      alert("날짜를 입력해주세요.");
      return;
    }

    onSave({
      user_id: userId,
      date,
      clock_in: clockIn || null,
      clock_out: clockOut || null,
      status,
      check_in_location_id: checkInLocationId || null,
      work_hours: null,
      overtime_hours: null,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-800">
            {log ? "출퇴근 기록 수정" : "출퇴근 기록 추가"}
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition"
          >
            <X size={20} className="text-gray-600" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              직원 <span className="text-red-500">*</span>
            </label>
            <select
              value={userId}
              onChange={(e) => setUserId(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">직원 선택</option>
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employee_number})
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              날짜 <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              출근 시간
            </label>
            <input
              type="time"
              value={clockIn}
              onChange={(e) => setClockIn(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              퇴근 시간
            </label>
            <input
              type="time"
              value={clockOut}
              onChange={(e) => setClockOut(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              상태 <span className="text-red-500">*</span>
            </label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as "정상" | "지각" | "결근" | "휴가")}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="정상">정상</option>
              <option value="지각">지각</option>
              <option value="결근">결근</option>
              <option value="휴가">휴가</option>
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              출근 장소
            </label>
            <select
              value={checkInLocationId}
              onChange={(e) => setCheckInLocationId(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">출근 장소 선택 (선택사항)</option>
              {workplaces.map((place) => (
                <option key={place.id} value={place.id}>
                  {place.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex gap-3 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
            >
              취소
            </button>
            <button
              type="submit"
              className="flex-1 px-4 py-2 text-white rounded-lg hover:opacity-90 transition"
              style={{ backgroundColor: "var(--color-digiwood-green)" }}
            >
              {log ? "수정" : "추가"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
