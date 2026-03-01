"use client";

import { useState, useEffect } from "react";
import { Trash2, Plus } from "lucide-react";
import EmployeeModal from "@/components/EmployeeModal";
import type { Employee } from "@/types/employee";
import type { Department } from "@/types/department";
import {
  getEmployees,
  createEmployee,
  updateEmployee,
  deleteEmployee,
  deleteEmployees,
  getDepartments,
} from "@/lib/api/client";

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedEmployee, setSelectedEmployee] = useState<Employee | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);

  // 현재 사용자 권한 및 ID 조회
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const response = await fetch("/api/current-user");
        const data = await response.json();
        setUserRole(data.role);
        setCurrentUserId(data.id);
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
      const [emps, depts] = await Promise.all([
        getEmployees(),
        getDepartments(),
      ]);
      setEmployees(emps);
      setDepartments(depts);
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
        await deleteEmployee(id);
        setEmployees(employees.filter((e) => e.id !== id));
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
        await deleteEmployees(selectedIds);
        setEmployees(employees.filter((e) => !selectedIds.includes(e.id)));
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
    if (selectedIds.length === employees.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(employees.map((e) => e.id));
    }
  };

  const handleSave = async (employee: Omit<Employee, "id" | "password"> & { password?: string }) => {
    try {
      if (selectedEmployee) {
        const updated = await updateEmployee(selectedEmployee.id, employee);
        setEmployees(
          employees.map((e) => (e.id === selectedEmployee.id ? updated : e))
        );
      } else {
        const created = await createEmployee(employee as Omit<Employee, "id">);
        setEmployees([created, ...employees]);
      }
      setIsModalOpen(false);
      setSelectedEmployee(null);
    } catch (error) {
      console.error("저장 실패:", error);
      alert("저장에 실패했습니다.");
    }
  };

  const getDepartmentName = (departmentId: string) => {
    const dept = departments.find((d) => d.id === departmentId);
    return dept ? dept.name : "-";
  };

  const getRoleName = (role: string) => {
    switch (role) {
      case "user":
        return "사용자";
      case "manager":
        return "관리자";
      case "super_admin":
        return "총괄책임자";
      default:
        return role;
    }
  };

  return (
    <div className="w-full h-full p-4 md:p-8 pt-16 md:pt-8">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex-1">
            <h1 className="text-lg md:text-2xl font-bold text-gray-800">직원 관리</h1>
            <p className="text-sm md:text-base text-gray-600 mt-1">
              직원 정보를 관리합니다.
            </p>
          </div>
          {userRole === "super_admin" && (
            <button
              onClick={() => {
                setSelectedEmployee(null);
                setIsModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-3 md:px-4 py-2 text-white rounded-lg hover:opacity-90 transition text-sm md:text-base flex-shrink-0"
              style={{ backgroundColor: "var(--color-digiwood-green)" }}
            >
              <Plus size={18} />
              <span className="font-medium">직원 추가하기</span>
            </button>
          )}
        </div>

        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="overflow-x-auto">
            <table className="w-full table-auto">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  {userRole === "super_admin" && (
                    <th className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                      <input
                        type="checkbox"
                        checked={
                          selectedIds.length === employees.length &&
                          employees.length > 0
                        }
                        onChange={handleSelectAll}
                        className="w-4 h-4 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                    사원번호
                  </th>
                  <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                    이름
                  </th>
                  <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                    부서
                  </th>
                  <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                    직급
                  </th>
                  <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                    권한
                  </th>
                  <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                    입사일
                  </th>
                  {userRole === "super_admin" && (
                    <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                      작업
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={userRole === "super_admin" ? 8 : 6} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                      로딩 중...
                    </td>
                  </tr>
                ) : employees.length === 0 ? (
                  <tr>
                    <td colSpan={userRole === "super_admin" ? 8 : 6} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                      등록된 직원이 없습니다.
                    </td>
                  </tr>
                ) : (
                  employees.map((employee) => {
                    // 본인 또는 총괄책임자만 수정 가능
                    const canEdit = userRole === "super_admin" || currentUserId === employee.id;

                    return (
                      <tr
                        key={employee.id}
                        className="border-b border-gray-100 hover:bg-gray-50 transition"
                      >
                        {userRole === "super_admin" && (
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                            <input
                              type="checkbox"
                              checked={selectedIds.includes(employee.id)}
                              onChange={() => handleCheckboxChange(employee.id)}
                              className="w-4 h-4 cursor-pointer"
                            />
                          </td>
                        )}
                        <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 text-center whitespace-nowrap">
                          {employee.employee_number}
                        </td>
                        <td className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                          {canEdit ? (
                            <button
                              onClick={() => {
                                setSelectedEmployee(employee);
                                setIsModalOpen(true);
                              }}
                              className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline whitespace-nowrap"
                            >
                              {employee.name}
                            </button>
                          ) : (
                            <span className="text-sm font-medium text-gray-800 whitespace-nowrap">
                              {employee.name}
                            </span>
                          )}
                        </td>
                        <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 text-center whitespace-nowrap">
                          {getDepartmentName(employee.department_id)}
                        </td>
                        <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 text-center whitespace-nowrap">
                          {employee.position}
                        </td>
                        <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 text-center whitespace-nowrap">
                          {getRoleName(employee.role)}
                        </td>
                        <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 text-center whitespace-nowrap">
                          {employee.join_date}
                        </td>
                        {userRole === "super_admin" && (
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                            <button
                              onClick={() => handleDelete(employee.id)}
                              className="p-1.5 text-red-600 hover:bg-red-50 rounded transition"
                              title="삭제"
                            >
                              <Trash2 size={16} />
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })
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
        <EmployeeModal
          employee={selectedEmployee}
          departments={departments}
          currentUserRole={userRole}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedEmployee(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
