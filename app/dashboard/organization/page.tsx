"use client";

import { useState, useEffect } from "react";
import { Trash2, Plus } from "lucide-react";
import DepartmentModal from "@/components/DepartmentModal";
import type { Department } from "@/types/department";
import type { Workplace } from "@/types/workplace";
import type { Employee } from "@/types/employee";
import {
  getDepartments,
  createDepartment,
  updateDepartment,
  deleteDepartment,
  deleteDepartments,
  getWorkplaces,
  getEmployees,
} from "@/lib/api/client";

export default function OrganizationPage() {
  const [departments, setDepartments] = useState<Department[]>([]);
  const [workplaces, setWorkplaces] = useState<Workplace[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDepartment, setSelectedDepartment] = useState<Department | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);

  // 현재 사용자 권한 조회
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const response = await fetch("/api/current-user");
        const data = await response.json();
        setUserRole(data.role);
      } catch (error) {
        console.error("사용자 정보 조회 실패:", error);
      }
    };
    fetchCurrentUser();
  }, []);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [depts, places, emps] = await Promise.all([
        getDepartments(),
        getWorkplaces(),
        getEmployees(),
      ]);
      setDepartments(depts);
      setWorkplaces(places);
      setEmployees(emps);
    } catch (error) {
      console.error("데이터를 불러오는데 실패했습니다:", error);
      alert("데이터를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("정말 삭제하시겠습니까?")) {
      try {
        await deleteDepartment(id);
        setDepartments(departments.filter((d) => d.id !== id));
      } catch (error) {
        console.error("삭제 실패:", error);
        alert("삭제에 실패했습니다.");
      }
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) {
      alert("삭제할 항목을 선택해주세요.");
      return;
    }
    if (confirm(`선택한 ${selectedIds.length}개 항목을 삭제하시겠습니까?`)) {
      try {
        await deleteDepartments(selectedIds);
        setDepartments(departments.filter((d) => !selectedIds.includes(d.id)));
        setSelectedIds([]);
      } catch (error) {
        console.error("일괄 삭제 실패:", error);
        alert("삭제에 실패했습니다.");
      }
    }
  };

  const handleCheckboxChange = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === departments.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(departments.map((d) => d.id));
    }
  };

  const handleSave = async (department: Omit<Department, "id">) => {
    try {
      if (selectedDepartment) {
        const updated = await updateDepartment(selectedDepartment.id, department);
        setDepartments(
          departments.map((d) => (d.id === selectedDepartment.id ? updated : d))
        );
      } else {
        const created = await createDepartment(department);
        setDepartments([created, ...departments]);
      }
      setIsModalOpen(false);
      setSelectedDepartment(null);
    } catch (error) {
      console.error("저장 실패:", error);
      alert("저장에 실패했습니다.");
    }
  };

  const getWorkplaceName = (workPlaceId: string) => {
    const workplace = workplaces.find((w) => w.id === workPlaceId);
    return workplace ? workplace.name : "-";
  };

  const getManagerName = (managerId: string | null) => {
    if (!managerId) return "-";
    const manager = employees.find((e) => e.id === managerId);
    return manager ? `${manager.name} (${manager.position})` : "-";
  };

  return (
    <div className="w-full h-full p-4 md:p-8 pt-16 md:pt-8">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex-1">
            <h1 className="text-lg md:text-2xl font-bold text-gray-800">조직 관리</h1>
            <p className="text-sm md:text-base text-gray-600 mt-1">
              부서를 관리하고 작업장을 배정할 수 있습니다.
            </p>
          </div>
          {userRole === "super_admin" && (
            <button
              onClick={() => {
                setSelectedDepartment(null);
                setIsModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-3 md:px-4 py-2 text-white rounded-lg hover:opacity-90 transition text-sm md:text-base flex-shrink-0"
              style={{ backgroundColor: "var(--color-digiwood-green)" }}
            >
              <Plus size={18} />
              <span className="font-medium">부서 추가하기</span>
            </button>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[700px]">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  {userRole === "super_admin" && (
                    <th className="py-2 md:py-3 px-2 md:px-4 text-left">
                      <input
                        type="checkbox"
                        checked={
                          selectedIds.length === departments.length &&
                          departments.length > 0
                        }
                        onChange={handleSelectAll}
                        className="w-4 h-4 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="py-2 md:py-3 px-2 md:px-4 text-left text-sm font-semibold text-gray-700 whitespace-nowrap">
                    부서명
                  </th>
                  <th className="py-2 md:py-3 px-2 md:px-4 text-left text-sm font-semibold text-gray-700 whitespace-nowrap">
                    관리자
                  </th>
                  <th className="py-2 md:py-3 px-2 md:px-4 text-left text-sm font-semibold text-gray-700 whitespace-nowrap">
                    작업장
                  </th>
                  {userRole === "super_admin" && (
                    <th className="py-2 md:py-3 px-2 md:px-4 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                      작업
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={userRole === "super_admin" ? 5 : 3} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                      로딩 중...
                    </td>
                  </tr>
                ) : departments.length === 0 ? (
                  <tr>
                    <td colSpan={userRole === "super_admin" ? 5 : 3} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                      등록된 부서가 없습니다.
                    </td>
                  </tr>
                ) : (
                  departments.map((department) => (
                    <tr
                      key={department.id}
                      className="border-b border-gray-100 hover:bg-gray-50 transition"
                    >
                      {userRole === "super_admin" && (
                        <td className="py-2 md:py-3 px-2 md:px-4">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(department.id)}
                            onChange={() => handleCheckboxChange(department.id)}
                            className="w-4 h-4 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-2 md:py-3 px-2 md:px-4">
                        {userRole === "super_admin" ? (
                          <button
                            onClick={() => {
                              setSelectedDepartment(department);
                              setIsModalOpen(true);
                            }}
                            className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline whitespace-nowrap"
                          >
                            {department.name}
                          </button>
                        ) : (
                          <span className="text-sm font-medium text-gray-800 whitespace-nowrap">
                            {department.name}
                          </span>
                        )}
                      </td>
                      <td className="py-2 md:py-3 px-2 md:px-4 text-sm text-gray-700">
                        {getManagerName(department.manager_id)}
                      </td>
                      <td className="py-2 md:py-3 px-2 md:px-4 text-sm text-gray-700">
                        {getWorkplaceName(department.work_place_id)}
                      </td>
                      {userRole === "super_admin" && (
                        <td className="py-2 md:py-3 px-2 md:px-4 text-center">
                          <button
                            onClick={() => handleDelete(department.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded transition"
                            title="삭제"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {userRole === "super_admin" && selectedIds.length > 0 && (
            <div className="p-4 border-t border-gray-200 bg-gray-50">
              <button
                onClick={handleBulkDelete}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
              >
                <Trash2 size={16} />
                <span className="text-sm font-medium">
                  선택 항목 삭제 ({selectedIds.length}개)
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {isModalOpen && (
        <DepartmentModal
          department={selectedDepartment}
          workplaces={workplaces}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedDepartment(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
