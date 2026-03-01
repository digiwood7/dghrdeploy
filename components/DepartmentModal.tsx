"use client";

import { useState, useEffect } from "react";
import { X } from "lucide-react";
import type { Department } from "@/types/department";
import type { Workplace } from "@/types/workplace";
import type { Employee } from "@/types/employee";
import { getEmployees } from "@/lib/api/client";

interface DepartmentModalProps {
  department: Department | null;
  workplaces: Workplace[];
  onClose: () => void;
  onSave: (department: Omit<Department, "id">) => void;
}

export default function DepartmentModal({
  department,
  workplaces,
  onClose,
  onSave,
}: DepartmentModalProps) {
  const [name, setName] = useState("");
  const [managerId, setManagerId] = useState("");
  const [workPlaceId, setWorkPlaceId] = useState("");
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [filteredEmployees, setFilteredEmployees] = useState<Employee[]>([]);

  // 직원 목록 로드
  useEffect(() => {
    const loadEmployees = async () => {
      try {
        const data = await getEmployees();
        setEmployees(data);
      } catch (error) {
        console.error("직원 목록 로드 실패:", error);
      }
    };
    loadEmployees();
  }, []);

  // 부서 변경 시 필터링된 직원 목록 업데이트
  useEffect(() => {
    if (department) {
      // 수정 모드: 현재 부서의 직원만 표시
      const filtered = employees.filter((emp) => emp.department_id === department.id);
      setFilteredEmployees(filtered);
    } else {
      // 추가 모드: 모든 직원 표시
      setFilteredEmployees(employees);
    }
  }, [department, employees]);

  useEffect(() => {
    if (department) {
      setName(department.name);
      setManagerId(department.manager_id || "");
      setWorkPlaceId(department.work_place_id);
    } else {
      setName("");
      setManagerId("");
      setWorkPlaceId(workplaces[0]?.id || "");
    }
  }, [department, workplaces]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();

    if (!name.trim()) {
      alert("부서명을 입력해주세요.");
      return;
    }

    if (!workPlaceId) {
      alert("작업장을 선택해주세요.");
      return;
    }

    onSave({
      name: name.trim(),
      manager_id: managerId.trim() || null,
      work_place_id: workPlaceId,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between p-6 border-b border-gray-200">
          <h2 className="text-xl font-bold text-gray-800">
            {department ? "부서 수정" : "부서 추가"}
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
              부서명 <span className="text-red-500">*</span>
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              placeholder="예: 개발팀"
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              관리자
            </label>
            <select
              value={managerId}
              onChange={(e) => setManagerId(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">관리자 선택 (선택사항)</option>
              {filteredEmployees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.employee_number}) - {emp.position}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-sm font-medium text-gray-700 mb-2">
              작업장 <span className="text-red-500">*</span>
            </label>
            <select
              value={workPlaceId}
              onChange={(e) => setWorkPlaceId(e.target.value)}
              className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
            >
              <option value="">작업장 선택</option>
              {workplaces.map((workplace) => (
                <option key={workplace.id} value={workplace.id}>
                  {workplace.name}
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
              {department ? "수정" : "추가"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
