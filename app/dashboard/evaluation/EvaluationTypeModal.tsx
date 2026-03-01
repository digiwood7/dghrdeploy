"use client";

import { useState, useEffect } from "react";
import { X, Save, Users } from "lucide-react";

type Employee = {
  id: string;
  name: string;
  position: string;
  department_id: string;
  department_name: string;
  evaluation_type: string | null;
};

type Props = {
  periodId: string;
  periodTitle: string;
  onClose: () => void;
  onSave: () => void;
};

const EVALUATION_TYPES = ["생산", "디자인", "관리", "공통"] as const;

export default function EvaluationTypeModal({ periodId, periodTitle, onClose, onSave }: Props) {
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [changes, setChanges] = useState<Map<string, string | null>>(new Map());

  // 직원 및 평가 유형 데이터 로드
  useEffect(() => {
    const loadData = async () => {
      try {
        const response = await fetch(`/api/evaluation/employee-types?period_id=${periodId}`);
        if (!response.ok) throw new Error("데이터 로드 실패");
        const data = await response.json();
        setEmployees(data.employees || []);
      } catch (err) {
        console.error("평가 유형 로드 오류:", err);
        setError(err instanceof Error ? err.message : "로드 실패");
      } finally {
        setIsLoading(false);
      }
    };

    loadData();
  }, [periodId]);

  // 평가 유형 변경 핸들러
  const handleTypeChange = (employeeId: string, newType: string | null) => {
    setChanges((prev) => {
      const next = new Map(prev);
      next.set(employeeId, newType);
      return next;
    });
  };

  // 저장
  const handleSave = async () => {
    setIsSaving(true);
    setError(null);

    try {
      // 변경된 내용 + 기존 내용 합쳐서 전체 저장
      const employeeTypes = employees.map((emp) => ({
        employee_id: emp.id,
        evaluation_type: changes.has(emp.id) ? changes.get(emp.id) : emp.evaluation_type,
      }));

      const response = await fetch("/api/evaluation/employee-types", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period_id: periodId,
          employee_types: employeeTypes,
        }),
      });

      if (!response.ok) {
        const data = await response.json();
        throw new Error(data.error || "저장 실패");
      }

      onSave();
      onClose();
    } catch (err) {
      console.error("저장 오류:", err);
      setError(err instanceof Error ? err.message : "저장 실패");
    } finally {
      setIsSaving(false);
    }
  };

  // 부서별로 그룹화
  const groupedByDepartment = employees.reduce(
    (acc, emp) => {
      const dept = emp.department_name || "미지정";
      if (!acc[dept]) acc[dept] = [];
      acc[dept].push(emp);
      return acc;
    },
    {} as Record<string, Employee[]>
  );

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-4xl max-h-[90vh] flex flex-col">
        {/* 헤더 */}
        <div className="p-4 border-b flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Users className="w-5 h-5 text-blue-600" />
            <h2 className="text-lg font-bold">평가 유형 설정</h2>
            <span className="text-sm text-gray-500">- {periodTitle}</span>
          </div>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* 안내 */}
        <div className="px-4 py-3 bg-blue-50 border-b text-sm text-blue-700">
          <strong>안내:</strong> 소속 부서와 다른 평가 항목을 적용할 직원을 선택하세요.
          <br />
          &quot;소속 부서 기준&quot;을 선택하면 해당 직원의 소속 부서 평가 항목이 적용됩니다.
        </div>

        {/* 에러 */}
        {error && (
          <div className="px-4 py-2 bg-red-50 text-red-700 text-sm border-b">
            {error}
          </div>
        )}

        {/* 본문 */}
        <div className="flex-1 overflow-auto p-4">
          {isLoading ? (
            <div className="text-center py-8 text-gray-500">로딩 중...</div>
          ) : (
            <div className="space-y-6">
              {Object.entries(groupedByDepartment)
                .sort(([a], [b]) => a.localeCompare(b))
                .map(([deptName, deptEmployees]) => (
                  <div key={deptName}>
                    <h3 className="font-bold text-gray-700 mb-2 pb-1 border-b">
                      {deptName} ({deptEmployees.length}명)
                    </h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2">
                      {deptEmployees.map((emp) => {
                        const currentType = changes.has(emp.id)
                          ? changes.get(emp.id)
                          : emp.evaluation_type;

                        return (
                          <div
                            key={emp.id}
                            className="flex items-center justify-between p-2 bg-gray-50 rounded-lg"
                          >
                            <div>
                              <span className="font-medium">{emp.name}</span>
                              <span className="text-sm text-gray-500 ml-2">{emp.position}</span>
                            </div>
                            <select
                              value={currentType || ""}
                              onChange={(e) =>
                                handleTypeChange(emp.id, e.target.value || null)
                              }
                              className={`border rounded px-2 py-1 text-sm ${
                                currentType
                                  ? "bg-yellow-50 border-yellow-300"
                                  : "bg-white border-gray-300"
                              }`}
                            >
                              <option value="">소속 부서 기준</option>
                              {EVALUATION_TYPES.map((type) => (
                                <option key={type} value={type}>
                                  {type}
                                </option>
                              ))}
                            </select>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                ))}
            </div>
          )}
        </div>

        {/* 푸터 */}
        <div className="p-4 border-t flex justify-end gap-2">
          <button
            onClick={onClose}
            className="px-4 py-2 text-gray-600 hover:bg-gray-100 rounded-lg transition-colors"
          >
            취소
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:opacity-50"
          >
            <Save className="w-4 h-4" />
            {isSaving ? "저장 중..." : "저장"}
          </button>
        </div>
      </div>
    </div>
  );
}
