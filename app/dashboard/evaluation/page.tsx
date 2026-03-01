"use client";

import { useState, useEffect, useCallback, useMemo } from "react";
import {
  AlertCircle,
  CheckCircle,
  Printer,
  Users,
  ClipboardList,
  Settings,
  Calendar,
  ChevronDown,
  ChevronRight,
  Eye,
  X,
  Save,
  Plus,
  UserCog,
} from "lucide-react";
import EvaluationTypeModal from "./EvaluationTypeModal";
import { getGrade, generateAdminPrintHTML, generateEmployeePrintHTML, printHTML } from "./print-utils";

// 타입 정의
type EvaluationPeriod = {
  id: string;
  year: number;
  title: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
};

type EvaluationItem = {
  id: string;
  category: "common" | "type" | "peer";
  evaluation_type?: string | null;
  item_name: string;
  item_description: string;
  sort_order: number;
  self_score?: number | null;
  manager_score?: number | null;
  avg_score?: number | null;
  evaluator_count?: number;
};

type TeamMember = {
  id: string;
  name: string;
  position: string;
};

type CurrentUser = {
  id: string;
  name: string;
  role: string;
  department_id: string;
  department_name?: string;
};

type DepartmentStatus = {
  department_id: string;
  department_name: string;
  employees: Array<{
    id: string;
    name: string;
    position: string;
    self_eval_completed: boolean;
    peer_eval_completed: boolean;
    manager_eval_completed: boolean;
    self_score_total: number;
    manager_score_total: number;
    peer_score_total: number;
    peer_score_count: number;
    final_comment: string | null;
  }>;
};

type PeerEvalReceived = {
  id: string;
  item_id: string;
  score: number | null;
  evaluator: { id: string; name: string };
  item: { id: string; item_name: string; sort_order: number };
};

type EmployeeDetail = {
  employee: {
    id: string;
    name: string;
    position: string;
    department_name: string;
  };
  status: {
    self_eval_completed: boolean;
    peer_eval_completed: boolean;
    manager_eval_completed: boolean;
    final_comment: string | null;
    manager_comment: string | null;
  };
  self_evaluations: EvaluationItem[];
  peer_evaluations: EvaluationItem[];
  peer_evals_received?: PeerEvalReceived[];
};

export default function EvaluationPage() {
  const [currentUser, setCurrentUser] = useState<CurrentUser | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [successMessage, setSuccessMessage] = useState<string | null>(null);

  // 현재 사용자 정보 로드
  useEffect(() => {
    const loadCurrentUser = async () => {
      try {
        const response = await fetch("/api/current-user");
        const data = await response.json();
        setCurrentUser({
          id: data.id,
          name: data.name,
          role: data.role,
          department_id: data.department_id,
          department_name: data.department_name,
        });
      } catch (err) {
        console.error("사용자 정보 로드 오류:", err);
        setError("사용자 정보를 불러오는데 실패했습니다.");
      } finally {
        setIsLoading(false);
      }
    };

    loadCurrentUser();
  }, []);

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">로딩 중...</div>
      </div>
    );
  }

  if (!currentUser) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-red-500">사용자 정보를 불러올 수 없습니다.</div>
      </div>
    );
  }

  // 총괄책임자 화면
  if (currentUser.role === "super_admin") {
    return (
      <AdminEvaluationView
        currentUser={currentUser}
        error={error}
        setError={setError}
        successMessage={successMessage}
        setSuccessMessage={setSuccessMessage}
      />
    );
  }

  // 일반 사용자 화면
  return (
    <EmployeeEvaluationView
      currentUser={currentUser}
      error={error}
      setError={setError}
      successMessage={successMessage}
      setSuccessMessage={setSuccessMessage}
    />
  );
}

// ============================================
// 총괄책임자 화면
// ============================================
function AdminEvaluationView({
  currentUser,
  error,
  setError,
  successMessage,
  setSuccessMessage,
}: {
  currentUser: CurrentUser;
  error: string | null;
  setError: (v: string | null) => void;
  successMessage: string | null;
  setSuccessMessage: (v: string | null) => void;
}) {
  const [periods, setPeriods] = useState<EvaluationPeriod[]>([]);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear() - 1); // 기본값: 전년도 (2025년)
  const [selectedPeriod, setSelectedPeriod] = useState<EvaluationPeriod | null>(null);
  const [departments, setDepartments] = useState<DepartmentStatus[]>([]);
  const [summary, setSummary] = useState({
    total_employees: 0,
    self_eval_completed: 0,
    peer_eval_completed: 0,
    manager_eval_completed: 0,
  });
  const [expandedDepts, setExpandedDepts] = useState<Set<string>>(new Set());
  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);

  // 직원 상세 모달
  const [selectedEmployee, setSelectedEmployee] = useState<EmployeeDetail | null>(null);
  const [showEmployeeModal, setShowEmployeeModal] = useState(false);

  // 기간 설정 모달
  const [showPeriodModal, setShowPeriodModal] = useState(false);
  const [periodForm, setPeriodForm] = useState({
    year: new Date().getFullYear(),
    title: "",
    start_date: "",
    end_date: "",
    is_active: true,
  });

  // 평가 유형 설정 모달
  const [showTypeModal, setShowTypeModal] = useState(false);

  // 초기 데이터 로드
  useEffect(() => {
    const loadPeriods = async () => {
      try {
        const response = await fetch("/api/evaluation/periods?all=true");
        const data = await response.json();
        setPeriods(data.periods || []);

        // 현재 활성화된 평가 기간이 있으면 해당 연도 선택, 없으면 전년도 유지
        if (data.periods && data.periods.length > 0) {
          const today = new Date().toISOString().split("T")[0];
          const activePeriod = data.periods.find(
            (p: EvaluationPeriod) => p.is_active && p.start_date <= today && p.end_date >= today
          );

          if (activePeriod) {
            // 현재 진행 중인 평가 기간이 있으면 해당 연도 선택
            setSelectedYear(activePeriod.year);
          }
          // 활성화된 기간이 없으면 기본값(전년도) 유지
        }
      } catch (err) {
        console.error("평가 기간 로드 오류:", err);
      } finally {
        setIsLoading(false);
      }
    };

    loadPeriods();
  }, []);

  // 선택된 년도의 기간 설정
  useEffect(() => {
    const period = periods.find((p) => p.year === selectedYear);
    setSelectedPeriod(period || null);
  }, [selectedYear, periods]);

  // 선택된 기간의 현황 로드
  useEffect(() => {
    if (!selectedPeriod) {
      setDepartments([]);
      setSummary({
        total_employees: 0,
        self_eval_completed: 0,
        peer_eval_completed: 0,
        manager_eval_completed: 0,
      });
      return;
    }

    const loadStatus = async () => {
      try {
        const response = await fetch(`/api/evaluation/all-status?period_id=${selectedPeriod.id}`);
        const data = await response.json();
        setDepartments(data.departments || []);
        setSummary(data.summary || {
          total_employees: 0,
          self_eval_completed: 0,
          peer_eval_completed: 0,
          manager_eval_completed: 0,
        });
        // 모든 부서 펼치기
        setExpandedDepts(new Set(data.departments?.map((d: DepartmentStatus) => d.department_id) || []));
      } catch (err) {
        console.error("현황 로드 오류:", err);
      }
    };

    loadStatus();
  }, [selectedPeriod]);

  // 년도 목록 생성 (최근 5년)
  const yearOptions = Array.from({ length: 5 }, (_, i) => new Date().getFullYear() - 2 + i);

  // 부서 펼침/접기 토글
  const toggleDept = (deptId: string) => {
    setExpandedDepts((prev) => {
      const newSet = new Set(prev);
      if (newSet.has(deptId)) {
        newSet.delete(deptId);
      } else {
        newSet.add(deptId);
      }
      return newSet;
    });
  };

  // 직원 상세 조회
  const handleViewEmployee = async (employeeId: string) => {
    if (!selectedPeriod) return;

    try {
      const response = await fetch(
        `/api/evaluation/employee-detail?period_id=${selectedPeriod.id}&employee_id=${employeeId}`
      );
      const data = await response.json();
      setSelectedEmployee(data);
      setShowEmployeeModal(true);
    } catch (err) {
      console.error("직원 상세 조회 오류:", err);
      setError("직원 정보를 불러오는데 실패했습니다.");
    }
  };

  // 평가 기간 저장
  const handleSavePeriod = async () => {
    if (!periodForm.year || !periodForm.title || !periodForm.start_date || !periodForm.end_date) {
      setError("모든 필드를 입력해주세요.");
      return;
    }

    setIsSaving(true);
    try {
      const response = await fetch("/api/evaluation/periods", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(periodForm),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "저장에 실패했습니다");
      }

      // 기존 기간 수정인지 새로 생성인지 확인
      const isExistingPeriod = periods.some((p) => p.year === periodForm.year);

      // 기간 목록 새로고침
      const periodsRes = await fetch("/api/evaluation/periods?all=true");
      const periodsData = await periodsRes.json();
      setPeriods(periodsData.periods || []);
      setSelectedYear(periodForm.year);

      // 평가 항목 초기화 (새로 생성된 경우에만)
      if (!isExistingPeriod && data.period?.id) {
        const initRes = await fetch("/api/evaluation/init-items", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ period_id: data.period.id }),
        });

        const initData = await initRes.json();

        if (!initRes.ok) {
          console.error("평가 항목 초기화 오류:", initData.error);
          setError(`평가 기간은 생성되었지만 항목 초기화 실패: ${initData.error}`);
          setShowPeriodModal(false);
          return;
        }

        console.log("평가 항목 초기화 완료:", initData);
      }

      setShowPeriodModal(false);
      setSuccessMessage(isExistingPeriod ? "평가 기간이 수정되었습니다." : "평가 기간 및 항목이 생성되었습니다.");
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      console.error("기간 저장 오류:", err);
      setError(err instanceof Error ? err.message : "저장에 실패했습니다");
    } finally {
      setIsSaving(false);
    }
  };

  // 새 기간 생성 폼 초기화
  const handleNewPeriod = () => {
    const year = new Date().getFullYear();
    setPeriodForm({
      year,
      title: `${year}년 인사평가`,
      start_date: `${year}-12-01`,
      end_date: `${year}-12-31`,
      is_active: true,
    });
    setShowPeriodModal(true);
  };

  // 기존 기간 수정
  const handleEditPeriod = () => {
    if (!selectedPeriod) return;
    setPeriodForm({
      year: selectedPeriod.year,
      title: selectedPeriod.title,
      start_date: selectedPeriod.start_date,
      end_date: selectedPeriod.end_date,
      is_active: selectedPeriod.is_active,
    });
    setShowPeriodModal(true);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">로딩 중...</div>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 bg-gray-100 min-h-screen">
      {/* 알림 */}
      {error && (
        <div className="max-w-6xl mx-auto mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">
            &times;
          </button>
        </div>
      )}
      {successMessage && (
        <div className="max-w-6xl mx-auto mb-4 p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg flex items-center gap-2">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* 헤더 */}
      <div className="max-w-6xl mx-auto mb-6">
        <div className="bg-white rounded-xl shadow-sm p-6">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold text-gray-900">인사평가 관리</h1>
              <p className="text-gray-500 mt-1">전체 직원의 인사평가 현황을 관리합니다.</p>
            </div>

            <div className="flex flex-wrap items-center gap-3">
              {/* 년도 선택 */}
              <div className="flex items-center gap-2">
                <Calendar className="w-5 h-5 text-gray-400" />
                <select
                  value={selectedYear}
                  onChange={(e) => setSelectedYear(parseInt(e.target.value))}
                  className="border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {yearOptions.map((year) => (
                    <option key={year} value={year}>
                      {year}년
                    </option>
                  ))}
                </select>
              </div>

              {/* 기간 설정 버튼 */}
              {selectedPeriod ? (
                <>
                  <button
                    onClick={() => setShowTypeModal(true)}
                    className="flex items-center gap-2 px-4 py-2 bg-indigo-100 text-indigo-700 rounded-lg hover:bg-indigo-200 transition-colors"
                  >
                    <UserCog className="w-4 h-4" />
                    평가 유형 설정
                  </button>
                  <button
                    onClick={handleEditPeriod}
                    className="flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-lg hover:bg-gray-200 transition-colors"
                  >
                    <Settings className="w-4 h-4" />
                    기간 수정
                  </button>
                </>
              ) : (
                <button
                  onClick={handleNewPeriod}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
                >
                  <Plus className="w-4 h-4" />
                  평가 기간 생성
                </button>
              )}
            </div>
          </div>

          {/* 기간 정보 */}
          {selectedPeriod && (
            <div className="mt-4 p-4 bg-blue-50 rounded-lg">
              <div className="flex flex-wrap items-center gap-4 text-sm">
                <span className="font-bold text-blue-800">{selectedPeriod.title}</span>
                <span className="text-blue-600">
                  {selectedPeriod.start_date} ~ {selectedPeriod.end_date}
                </span>
                <span
                  className={`px-2 py-1 rounded text-xs font-bold ${
                    selectedPeriod.is_active
                      ? "bg-green-100 text-green-700"
                      : "bg-gray-100 text-gray-500"
                  }`}
                >
                  {selectedPeriod.is_active ? "진행중" : "종료"}
                </span>
              </div>
            </div>
          )}
        </div>
      </div>

      {/* 통계 카드 */}
      {selectedPeriod && (
        <div className="max-w-6xl mx-auto mb-6 grid grid-cols-2 md:grid-cols-4 gap-4">
          <div className="bg-white rounded-xl shadow-sm p-4">
            <div className="text-sm text-gray-500">전체 직원</div>
            <div className="text-2xl font-bold text-gray-900">{summary.total_employees}명</div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-4">
            <div className="text-sm text-gray-500">본인평가 완료</div>
            <div className="text-2xl font-bold text-green-600">
              {summary.self_eval_completed}명
              <span className="text-sm font-normal text-gray-400 ml-1">
                ({summary.total_employees > 0
                  ? Math.round((summary.self_eval_completed / summary.total_employees) * 100)
                  : 0}%)
              </span>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-4">
            <div className="text-sm text-gray-500">다면평가 완료</div>
            <div className="text-2xl font-bold text-indigo-600">
              {summary.peer_eval_completed}명
              <span className="text-sm font-normal text-gray-400 ml-1">
                ({summary.total_employees > 0
                  ? Math.round((summary.peer_eval_completed / summary.total_employees) * 100)
                  : 0}%)
              </span>
            </div>
          </div>
          <div className="bg-white rounded-xl shadow-sm p-4">
            <div className="text-sm text-gray-500">관리자평가 완료</div>
            <div className="text-2xl font-bold text-orange-600">
              {summary.manager_eval_completed}명
              <span className="text-sm font-normal text-gray-400 ml-1">
                ({summary.total_employees > 0
                  ? Math.round((summary.manager_eval_completed / summary.total_employees) * 100)
                  : 0}%)
              </span>
            </div>
          </div>
        </div>
      )}

      {/* 부서별 현황 */}
      {selectedPeriod ? (
        <div className="max-w-6xl mx-auto">
          <div className="bg-white rounded-xl shadow-sm overflow-hidden">
            <div className="p-4 border-b border-gray-200">
              <h2 className="font-bold text-lg">부서별 평가 현황</h2>
            </div>

            {departments.length === 0 ? (
              <div className="p-8 text-center text-gray-500">등록된 직원이 없습니다.</div>
            ) : (
              <div className="divide-y divide-gray-200">
                {departments.map((dept) => (
                  <div key={dept.department_id}>
                    {/* 부서 헤더 */}
                    <button
                      onClick={() => toggleDept(dept.department_id)}
                      className="w-full flex items-center justify-between p-4 hover:bg-gray-50 transition-colors"
                    >
                      <div className="flex items-center gap-3">
                        {expandedDepts.has(dept.department_id) ? (
                          <ChevronDown className="w-5 h-5 text-gray-400" />
                        ) : (
                          <ChevronRight className="w-5 h-5 text-gray-400" />
                        )}
                        <span className="font-bold text-gray-900">{dept.department_name}</span>
                        <span className="text-sm text-gray-500">({dept.employees.length}명)</span>
                      </div>
                      <div className="flex items-center gap-4 text-sm">
                        <span className="text-green-600">
                          본인: {dept.employees.filter((e) => e.self_eval_completed).length}/{dept.employees.length}
                        </span>
                        <span className="text-indigo-600">
                          다면: {dept.employees.filter((e) => e.peer_eval_completed).length}/{dept.employees.length}
                        </span>
                      </div>
                    </button>

                    {/* 직원 목록 */}
                    {expandedDepts.has(dept.department_id) && (
                      <div className="bg-gray-50 border-t border-gray-200 overflow-x-auto">
                        <table className="w-full text-sm min-w-[800px]">
                          <thead className="bg-gray-100">
                            <tr>
                              <th className="px-3 py-2 text-left font-medium text-gray-600">이름</th>
                              <th className="px-3 py-2 text-left font-medium text-gray-600">직급</th>
                              <th className="px-2 py-2 text-center font-medium text-gray-600">본인평가</th>
                              <th className="px-2 py-2 text-center font-medium text-gray-600">다면평가</th>
                              <th className="px-2 py-2 text-center font-medium text-green-600">본인</th>
                              <th className="px-2 py-2 text-center font-medium text-orange-600">평가자</th>
                              <th className="px-2 py-2 text-center font-medium text-blue-600">평균</th>
                              <th className="px-2 py-2 text-center font-medium text-indigo-600">다면</th>
                              <th className="px-2 py-2 text-center font-medium text-gray-800 bg-gray-200">총점</th>
                              <th className="px-3 py-2 text-center font-medium text-gray-600">상세</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-gray-200 bg-white">
                            {dept.employees.map((emp) => {
                              const avgScore = (emp.self_score_total + emp.manager_score_total) / 2;
                              const totalScore = avgScore + emp.peer_score_total;
                              return (
                                <tr key={emp.id} className="hover:bg-gray-50">
                                  <td className="px-3 py-2 font-medium">{emp.name}</td>
                                  <td className="px-3 py-2 text-gray-500">{emp.position}</td>
                                  <td className="px-2 py-2 text-center">
                                    {emp.self_eval_completed ? (
                                      <span className="inline-flex items-center justify-center gap-1 text-green-600 text-xs">
                                        <CheckCircle className="w-3.5 h-3.5" />
                                        완료
                                      </span>
                                    ) : (
                                      <span className="text-gray-400 text-xs">미완료</span>
                                    )}
                                  </td>
                                  <td className="px-2 py-2 text-center">
                                    {emp.peer_eval_completed ? (
                                      <span className="inline-flex items-center justify-center gap-1 text-indigo-600 text-xs">
                                        <CheckCircle className="w-3.5 h-3.5" />
                                        완료
                                      </span>
                                    ) : (
                                      <span className="text-gray-400 text-xs">미완료</span>
                                    )}
                                  </td>
                                  <td className="px-2 py-2 text-center font-bold text-green-600">
                                    {emp.self_score_total > 0 ? emp.self_score_total.toFixed(1) : "-"}
                                  </td>
                                  <td className="px-2 py-2 text-center font-bold text-orange-600">
                                    {emp.manager_score_total > 0 ? emp.manager_score_total.toFixed(1) : "-"}
                                  </td>
                                  <td className="px-2 py-2 text-center font-bold text-blue-600">
                                    {(emp.self_score_total > 0 || emp.manager_score_total > 0) ? avgScore.toFixed(1) : "-"}
                                  </td>
                                  <td className="px-2 py-2 text-center font-bold text-indigo-600">
                                    {emp.peer_score_total > 0 ? emp.peer_score_total.toFixed(1) : "-"}
                                  </td>
                                  <td className="px-2 py-2 text-center font-bold text-gray-800 bg-gray-50">
                                    {(avgScore > 0 || emp.peer_score_total > 0) ? totalScore.toFixed(1) : "-"}
                                  </td>
                                  <td className="px-3 py-2">
                                    <div className="flex justify-center">
                                      <button
                                        onClick={() => handleViewEmployee(emp.id)}
                                        className={`px-2 py-1 text-xs font-medium rounded transition-colors inline-flex items-center gap-1 ${
                                          emp.manager_eval_completed
                                            ? "bg-green-600 text-white hover:bg-green-700"
                                            : "bg-blue-600 text-white hover:bg-blue-700"
                                        }`}
                                        title="상세 보기"
                                      >
                                        {emp.manager_eval_completed ? (
                                          <>
                                            <CheckCircle className="w-3 h-3" />
                                            평가완료
                                          </>
                                        ) : (
                                          <>
                                            <Eye className="w-3 h-3" />
                                            평가
                                          </>
                                        )}
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              );
                            })}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      ) : (
        <div className="max-w-6xl mx-auto">
          <div className="bg-white rounded-xl shadow-sm p-12 text-center">
            <Calendar className="w-16 h-16 text-gray-300 mx-auto mb-4" />
            <h2 className="text-xl font-bold text-gray-700 mb-2">평가 기간이 없습니다</h2>
            <p className="text-gray-500 mb-6">{selectedYear}년 인사평가 기간을 설정해주세요.</p>
            <button
              onClick={handleNewPeriod}
              className="inline-flex items-center gap-2 px-6 py-3 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors"
            >
              <Plus className="w-5 h-5" />
              평가 기간 생성
            </button>
          </div>
        </div>
      )}

      {/* 평가 유형 설정 모달 */}
      {showTypeModal && selectedPeriod && (
        <EvaluationTypeModal
          periodId={selectedPeriod.id}
          periodTitle={selectedPeriod.title}
          onClose={() => setShowTypeModal(false)}
          onSave={() => {
            setSuccessMessage("평가 유형이 저장되었습니다.");
            setTimeout(() => setSuccessMessage(null), 3000);
          }}
        />
      )}

      {/* 기간 설정 모달 */}
      {showPeriodModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-md">
            <div className="flex items-center justify-between p-4 border-b">
              <h3 className="font-bold text-lg">평가 기간 설정</h3>
              <button
                onClick={() => setShowPeriodModal(false)}
                className="p-1 hover:bg-gray-100 rounded transition-colors"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 space-y-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">년도</label>
                <select
                  value={periodForm.year}
                  onChange={(e) =>
                    setPeriodForm((prev) => ({
                      ...prev,
                      year: parseInt(e.target.value),
                      title: `${e.target.value}년 인사평가`,
                    }))
                  }
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  {yearOptions.map((year) => (
                    <option key={year} value={year}>
                      {year}년
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-gray-700 mb-1">평가 명칭</label>
                <input
                  type="text"
                  value={periodForm.title}
                  onChange={(e) => setPeriodForm((prev) => ({ ...prev, title: e.target.value }))}
                  className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  placeholder="예: 2026년 인사평가"
                />
              </div>
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">시작일</label>
                  <input
                    type="date"
                    value={periodForm.start_date}
                    onChange={(e) => setPeriodForm((prev) => ({ ...prev, start_date: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">종료일</label>
                  <input
                    type="date"
                    value={periodForm.end_date}
                    onChange={(e) => setPeriodForm((prev) => ({ ...prev, end_date: e.target.value }))}
                    className="w-full border border-gray-300 rounded-lg px-3 py-2 focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="checkbox"
                  id="is_active"
                  checked={periodForm.is_active}
                  onChange={(e) => setPeriodForm((prev) => ({ ...prev, is_active: e.target.checked }))}
                  className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
                />
                <label htmlFor="is_active" className="text-sm text-gray-700">
                  평가 활성화 (직원들이 평가 입력 가능)
                </label>
              </div>
            </div>
            <div className="flex gap-3 p-4 border-t bg-gray-50 rounded-b-xl">
              <button
                onClick={() => setShowPeriodModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors"
              >
                취소
              </button>
              <button
                onClick={handleSavePeriod}
                disabled={isSaving}
                className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition-colors disabled:bg-gray-400 flex items-center justify-center gap-2"
              >
                {isSaving ? (
                  "저장 중..."
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    저장
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 직원 상세 모달 */}
      {showEmployeeModal && selectedEmployee && (
        <EmployeeDetailModal
          employee={selectedEmployee}
          periodId={selectedPeriod?.id || ""}
          onClose={() => setShowEmployeeModal(false)}
          onSaved={() => {
            // 저장 후 데이터 새로고침
            if (selectedPeriod) {
              fetch(`/api/evaluation/all-status?period_id=${selectedPeriod.id}`)
                .then((res) => res.json())
                .then((data) => {
                  setDepartments(data.departments || []);
                  setSummary(data.summary || {
                    total_employees: 0,
                    self_eval_completed: 0,
                    peer_eval_completed: 0,
                    manager_eval_completed: 0,
                  });
                });
            }
            setSuccessMessage("평가가 저장되었습니다.");
            setTimeout(() => setSuccessMessage(null), 3000);
          }}
          setError={setError}
        />
      )}
    </div>
  );
}

// ============================================
// 직원 상세 평가 모달 (총괄책임자용)
// ============================================
function EmployeeDetailModal({
  employee,
  periodId,
  onClose,
  onSaved,
  setError,
}: {
  employee: EmployeeDetail;
  periodId: string;
  onClose: () => void;
  onSaved: () => void;
  setError: (v: string | null) => void;
}) {
  const [managerScores, setManagerScores] = useState<Record<string, number | null>>({});
  const [managerComment, setManagerComment] = useState(employee.status.manager_comment || "");
  const [isSaving, setIsSaving] = useState(false);

  // 초기 점수 로드
  useEffect(() => {
    const initialScores: Record<string, number | null> = {};
    employee.self_evaluations.forEach((item) => {
      initialScores[item.id] = item.manager_score ?? null;
    });
    setManagerScores(initialScores);
  }, [employee]);

  // 점수 변경
  const handleScoreChange = (itemId: string, value: string) => {
    const numValue = value === "" ? null : Math.min(5, Math.max(0, parseFloat(value)));
    setManagerScores((prev) => ({ ...prev, [itemId]: numValue }));
  };

  // 계산 함수들
  const selfTotal = employee.self_evaluations.reduce((sum, item) => sum + (item.self_score || 0), 0);
  const managerTotal = Object.values(managerScores).reduce((sum: number, score) => sum + (score || 0), 0);

  const peerTotal = employee.peer_evaluations.reduce((sum, item) => sum + (item.avg_score || 0), 0);

  // 최종 점수
  const avgSelfManager = (selfTotal + managerTotal) / 2;
  const finalScore = avgSelfManager + peerTotal;

  const gradeInfo = getGrade(finalScore);

  // 다면평가 세부 데이터 구성 (평가자별)
  const peerDetailsByEvaluator = useMemo(() => {
    if (!employee.peer_evals_received) return [];

    const evaluatorMap = new Map<string, { name: string; scores: Record<string, number> }>();

    employee.peer_evals_received.forEach((evalItem) => {
      const evaluatorId = evalItem.evaluator?.id;
      const evaluatorName = evalItem.evaluator?.name || "알 수 없음";

      if (!evaluatorMap.has(evaluatorId)) {
        evaluatorMap.set(evaluatorId, { name: evaluatorName, scores: {} });
      }

      if (evalItem.score !== null) {
        evaluatorMap.get(evaluatorId)!.scores[evalItem.item_id] = evalItem.score;
      }
    });

    return Array.from(evaluatorMap.entries()).map(([id, data]) => ({
      id,
      name: data.name,
      scores: data.scores,
      total: Object.values(data.scores).reduce((sum, s) => sum + s, 0),
    }));
  }, [employee.peer_evals_received]);

  // 저장
  const handleSave = async () => {
    setIsSaving(true);
    setError(null);

    try {
      const evaluations = employee.self_evaluations.map((item) => ({
        item_id: item.id,
        manager_score: managerScores[item.id] ?? null,
      }));

      const evalRes = await fetch("/api/evaluation/self-evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period_id: periodId,
          employee_id: employee.employee.id,
          evaluations,
        }),
      });

      if (!evalRes.ok) {
        const data = await evalRes.json();
        throw new Error(data.error || "점수 저장에 실패했습니다");
      }

      const statusRes = await fetch("/api/evaluation/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period_id: periodId,
          employee_id: employee.employee.id,
          manager_eval_completed: true,
          manager_comment: managerComment,
        }),
      });

      if (!statusRes.ok) {
        const data = await statusRes.json();
        throw new Error(data.error || "상태 저장에 실패했습니다");
      }

      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장에 실패했습니다");
    } finally {
      setIsSaving(false);
    }
  };

  const handlePrint = () => {
    const html = generateAdminPrintHTML({
      employeeName: employee.employee.name,
      departmentName: employee.employee.department_name,
      position: employee.employee.position,
      selfEvaluations: employee.self_evaluations,
      peerEvaluations: employee.peer_evaluations,
      managerScores,
      managerComment,
      selfTotal,
      managerTotal,
      peerTotal,
      finalScore,
      gradeInfo,
      finalComment: employee.status.final_comment,
    });
    printHTML(html);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-5xl max-h-[95vh] overflow-hidden flex flex-col">
        {/* 헤더 */}
        <div className="flex items-center justify-between p-4 border-b bg-gray-50">
          <div>
            <h3 className="font-bold text-lg">{employee.employee.name} 인사평가</h3>
            <p className="text-sm text-gray-500">
              {employee.employee.department_name} / {employee.employee.position}
            </p>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={handlePrint}
              className="flex items-center gap-2 px-4 py-2 bg-gray-600 text-white rounded-lg hover:bg-gray-700 transition-colors"
            >
              <Printer className="w-4 h-4" />
              인쇄
            </button>
            <button
              onClick={onClose}
              className="p-2 hover:bg-gray-200 rounded-lg transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* 본문 */}
        <div className="flex-1 overflow-y-auto p-6">
          {/* 상태 배지 */}
          <div className="flex gap-2 mb-4">
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
              employee.status.self_eval_completed ? "bg-green-100 text-green-700" : "bg-gray-100 text-gray-500"
            }`}>
              본인평가 {employee.status.self_eval_completed ? "완료" : "미완료"}
            </span>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
              employee.status.peer_eval_completed ? "bg-indigo-100 text-indigo-700" : "bg-gray-100 text-gray-500"
            }`}>
              다면평가 {employee.status.peer_eval_completed ? "완료" : "미완료"}
            </span>
            <span className={`px-3 py-1 rounded-full text-sm font-medium ${
              employee.status.manager_eval_completed ? "bg-orange-100 text-orange-700" : "bg-gray-100 text-gray-500"
            }`}>
              관리자평가 {employee.status.manager_eval_completed ? "완료" : "미완료"}
            </span>
          </div>

          {/* 개인 직무 평가 */}
          <div className="mb-6">
            <h4 className="font-bold mb-2 flex items-center gap-2">
              <span className="bg-slate-800 text-white w-6 h-6 rounded-full flex justify-center items-center text-xs">1</span>
              개인 직무 평가 (70점)
            </h4>
            <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-gray-300 text-sm min-w-[600px]">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border p-2 w-10">No</th>
                  <th className="border p-2 w-16">구분</th>
                  <th className="border p-2">평가 항목</th>
                  <th className="border p-2 w-12">배점</th>
                  <th className="border p-2 w-16 bg-green-50 text-green-800">본인</th>
                  <th className="border p-2 w-20 bg-orange-50 text-orange-800">평가자</th>
                  <th className="border p-2 w-16 bg-blue-50 text-blue-800">평균</th>
                </tr>
              </thead>
              <tbody>
                {employee.self_evaluations.map((item, idx) => {
                  const selfScore = item.self_score || 0;
                  const mgrScore = managerScores[item.id] || 0;
                  const avgScore = (selfScore + mgrScore) / 2;

                  return (
                    <tr key={item.id}>
                      <td className="border p-2 text-center text-gray-400">{idx + 1}</td>
                      <td className="border p-2 text-center text-xs font-medium">
                        <span className={item.category === "common" ? "text-slate-600" : "text-blue-600"}>
                          {item.category === "common" ? "공통" : "직무"}
                        </span>
                      </td>
                      <td className="border p-2 text-left">
                        <div className="font-medium">{item.item_name}</div>
                        <div className="text-xs text-gray-500">{item.item_description}</div>
                      </td>
                      <td className="border p-2 text-center text-gray-400">5</td>
                      <td className="border p-2 text-center font-bold text-green-600">
                        {item.self_score ?? "-"}
                      </td>
                      <td className="border p-1">
                        <input
                          type="number"
                          min="0"
                          max="5"
                          step="0.5"
                          value={managerScores[item.id] ?? ""}
                          onChange={(e) => handleScoreChange(item.id, e.target.value)}
                          className="w-full text-center border border-orange-200 bg-orange-50 p-1 font-bold text-orange-700 focus:outline-none focus:ring-2 focus:ring-orange-300 rounded"
                          placeholder="0"
                        />
                      </td>
                      <td className="border p-2 text-center font-bold text-blue-600">
                        {(selfScore > 0 || mgrScore > 0) ? avgScore.toFixed(1) : "-"}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 font-bold">
                  <td colSpan={4} className="border p-2 text-right">소계</td>
                  <td className="border p-2 text-center text-green-600">{selfTotal.toFixed(1)}</td>
                  <td className="border p-2 text-center text-orange-600">{managerTotal.toFixed(1)}</td>
                  <td className="border p-2 text-center text-blue-600">{((selfTotal + managerTotal) / 2).toFixed(1)}</td>
                </tr>
              </tfoot>
            </table>
            </div>
          </div>

          {/* 다면 평가 요약 */}
          <div className="mb-6">
            <h4 className="font-bold mb-2 flex items-center gap-2">
              <span className="bg-indigo-600 text-white w-6 h-6 rounded-full flex justify-center items-center text-xs">2</span>
              다면 평가 (30점)
            </h4>
            <div className="overflow-x-auto">
            <table className="w-full border-collapse border border-gray-300 text-sm min-w-[500px]">
              <thead className="bg-gray-100">
                <tr>
                  <th className="border p-2 w-10">No</th>
                  <th className="border p-2">평가 항목</th>
                  <th className="border p-2 w-12">배점</th>
                  <th className="border p-2 w-20">평가자 수</th>
                  <th className="border p-2 w-20 bg-indigo-50 text-indigo-800">평균 점수</th>
                </tr>
              </thead>
              <tbody>
                {employee.peer_evaluations.map((item, idx) => (
                  <tr key={item.id}>
                    <td className="border p-2 text-center text-gray-400">{idx + 1}</td>
                    <td className="border p-2 text-left">
                      <div className="font-medium">{item.item_name}</div>
                      <div className="text-xs text-gray-500">{item.item_description}</div>
                    </td>
                    <td className="border p-2 text-center text-gray-400">5</td>
                    <td className="border p-2 text-center text-gray-500">
                      {item.evaluator_count || 0}명
                    </td>
                    <td className="border p-2 text-center font-bold text-indigo-600">
                      {item.avg_score ? item.avg_score.toFixed(1) : "-"}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-gray-50 font-bold">
                  <td colSpan={4} className="border p-2 text-right">소계</td>
                  <td className="border p-2 text-center text-indigo-600">{peerTotal.toFixed(1)}</td>
                </tr>
              </tfoot>
            </table>
            </div>
          </div>

          {/* 다면 평가 세부 (평가자별) */}
          {peerDetailsByEvaluator.length > 0 && (
            <div className="mb-6">
              <h4 className="font-bold mb-2 text-sm text-gray-600">다면 평가 세부 (평가자별)</h4>
              <div className="overflow-x-auto">
                <table className="w-full border-collapse border border-gray-300 text-sm">
                  <thead className="bg-gray-100">
                    <tr>
                      <th className="border p-2 w-24">평가자</th>
                      {employee.peer_evaluations.map((item) => (
                        <th key={item.id} className="border p-2 text-xs" title={item.item_name}>
                          {item.item_name.length > 6 ? item.item_name.substring(0, 6) + ".." : item.item_name}
                        </th>
                      ))}
                      <th className="border p-2 w-16 bg-indigo-50">합계</th>
                    </tr>
                  </thead>
                  <tbody>
                    {peerDetailsByEvaluator.map((evaluator) => (
                      <tr key={evaluator.id}>
                        <td className="border p-2 font-medium">{evaluator.name}</td>
                        {employee.peer_evaluations.map((item) => (
                          <td key={item.id} className="border p-2 text-center">
                            {evaluator.scores[item.id] ?? "-"}
                          </td>
                        ))}
                        <td className="border p-2 text-center font-bold text-indigo-600">
                          {evaluator.total.toFixed(1)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* 종합 점수 */}
          <div className="border-2 border-slate-800 rounded-lg p-4 mb-6">
            <h4 className="font-bold mb-3 text-lg">종합 평가</h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4">
              <div className="bg-green-50 rounded-lg p-3 text-center">
                <div className="text-xs text-green-600 mb-1">본인 평가</div>
                <div className="text-xl font-bold text-green-700">{selfTotal.toFixed(1)}</div>
              </div>
              <div className="bg-orange-50 rounded-lg p-3 text-center">
                <div className="text-xs text-orange-600 mb-1">평가자 평가</div>
                <div className="text-xl font-bold text-orange-700">{managerTotal.toFixed(1)}</div>
              </div>
              <div className="bg-blue-50 rounded-lg p-3 text-center">
                <div className="text-xs text-blue-600 mb-1">개인 평균</div>
                <div className="text-xl font-bold text-blue-700">{((selfTotal + managerTotal) / 2).toFixed(1)}</div>
              </div>
              <div className="bg-indigo-50 rounded-lg p-3 text-center">
                <div className="text-xs text-indigo-600 mb-1">다면 평가</div>
                <div className="text-xl font-bold text-indigo-700">{peerTotal.toFixed(1)}</div>
              </div>
            </div>
            <div className="flex items-center justify-between bg-slate-100 rounded-lg p-4">
              <div>
                <div className="text-sm text-slate-600">최종 점수 (개인 평균 + 다면 평가)</div>
                <div className="text-3xl font-bold text-slate-800">{finalScore.toFixed(1)} <span className="text-lg font-normal">/ 100점</span></div>
              </div>
              <div className={`text-center px-6 py-3 rounded-lg ${gradeInfo.color}`}>
                <div className="text-4xl font-bold">{gradeInfo.grade}</div>
                <div className="text-sm">{gradeInfo.label}</div>
              </div>
            </div>
          </div>

          {/* 본인 종합 의견 */}
          <div className="mb-4">
            <h4 className="font-bold mb-2 text-sm text-gray-600">본인 종합 의견</h4>
            <div className="bg-gray-50 rounded-lg p-4 text-gray-800 whitespace-pre-wrap border min-h-[60px]">
              {employee.status.final_comment || <span className="text-gray-400">(작성된 의견 없음)</span>}
            </div>
          </div>

          {/* 총괄책임자 코멘트 */}
          <div className="mb-4">
            <h4 className="font-bold mb-2 text-sm text-gray-600">총괄책임자 평가 의견</h4>
            <textarea
              value={managerComment}
              onChange={(e) => setManagerComment(e.target.value)}
              className="w-full h-24 border border-gray-300 rounded-lg p-3 text-sm resize-none focus:border-orange-500 focus:outline-none focus:ring-2 focus:ring-orange-200"
              placeholder="평가 의견을 작성하세요..."
            />
          </div>
        </div>

        {/* 하단 버튼 */}
        <div className="p-4 border-t bg-gray-50 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-100 transition-colors"
          >
            취소
          </button>
          <button
            onClick={handleSave}
            disabled={isSaving}
            className="flex-1 px-4 py-2 bg-orange-600 text-white rounded-lg hover:bg-orange-700 transition-colors disabled:bg-gray-400 flex items-center justify-center gap-2"
          >
            {isSaving ? (
              "저장 중..."
            ) : (
              <>
                <Save className="w-4 h-4" />
                평가 저장
              </>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}

// ============================================
// 일반 사용자 화면
// ============================================
function EmployeeEvaluationView({
  currentUser,
  error,
  setError,
  successMessage,
  setSuccessMessage,
}: {
  currentUser: CurrentUser;
  error: string | null;
  setError: (v: string | null) => void;
  successMessage: string | null;
  setSuccessMessage: (v: string | null) => void;
}) {
  const [period, setPeriod] = useState<EvaluationPeriod | null>(null);
  const [commonItems, setCommonItems] = useState<EvaluationItem[]>([]);
  const [typeItems, setTypeItems] = useState<EvaluationItem[]>([]);
  const [peerItems, setPeerItems] = useState<EvaluationItem[]>([]);
  const [teamMembers, setTeamMembers] = useState<TeamMember[]>([]);

  const [selfScores, setSelfScores] = useState<Record<string, number | null>>({});
  const [peerScores, setPeerScores] = useState<Record<string, Record<string, number | null>>>({});
  const [selectedPeer, setSelectedPeer] = useState<string | null>(null);
  const [completedPeers, setCompletedPeers] = useState<Set<string>>(new Set());
  const [finalComment, setFinalComment] = useState("");

  const [isLoading, setIsLoading] = useState(true);
  const [isSaving, setIsSaving] = useState(false);
  const [activeTab, setActiveTab] = useState<"self" | "peer">("self");

  // 초기 데이터 로드
  useEffect(() => {
    const loadInitialData = async () => {
      setIsLoading(true);
      setError(null);

      try {
        // 1. 활성화된 평가 기간 조회
        const periodRes = await fetch("/api/evaluation/periods");
        const periodData = await periodRes.json();

        if (!periodData.period) {
          setError("현재 진행 중인 평가 기간이 없습니다.");
          setIsLoading(false);
          return;
        }
        setPeriod(periodData.period);

        // 2. 평가 항목 조회 (API가 자동으로 부서→유형 매핑)
        const [commonRes, typeRes, peerRes] = await Promise.all([
          fetch(`/api/evaluation/items?period_id=${periodData.period.id}&category=common`),
          fetch(`/api/evaluation/items?period_id=${periodData.period.id}&category=type&employee_id=${currentUser.id}`),
          fetch(`/api/evaluation/items?period_id=${periodData.period.id}&category=peer`),
        ]);

        const commonData = await commonRes.json();
        const typeData = await typeRes.json();
        const peerData = await peerRes.json();

        setCommonItems(commonData.items || []);
        setTypeItems(typeData.items || []); // 직무별(type) 평가 항목
        setPeerItems(peerData.items || []);

        // 3. 팀원 목록 조회 (평가 연도 이후 입사자 제외)
        const teamMembersRes = await fetch(`/api/evaluation/team-members?period_id=${periodData.period.id}`);
        const teamMembersData = await teamMembersRes.json();
        setTeamMembers(teamMembersData.teamMembers || []);

        // 4. 기존 본인 평가 점수 로드
        const selfEvalsRes = await fetch(`/api/evaluation/self-evaluations?period_id=${periodData.period.id}`);
        const selfEvalsData = await selfEvalsRes.json();

        const loadedSelfScores: Record<string, number | null> = {};
        (selfEvalsData.evaluations || []).forEach((e: { item_id: string; self_score: number | null }) => {
          loadedSelfScores[e.item_id] = e.self_score;
        });
        setSelfScores(loadedSelfScores);

        // 5. 기존 다면 평가 점수 로드
        const peerEvalsRes = await fetch(`/api/evaluation/peer-evaluations?period_id=${periodData.period.id}`);
        const peerEvalsData = await peerEvalsRes.json();

        const loadedPeerScores: Record<string, Record<string, number | null>> = {};
        const completedSet = new Set<string>();

        (peerEvalsData.evaluations || []).forEach((e: { evaluatee_id: string; item_id: string; score: number | null }) => {
          if (!loadedPeerScores[e.evaluatee_id]) {
            loadedPeerScores[e.evaluatee_id] = {};
          }
          loadedPeerScores[e.evaluatee_id][e.item_id] = e.score;
        });

        teamMembersData.teamMembers?.forEach((member: TeamMember) => {
          const memberScores = loadedPeerScores[member.id];
          if (memberScores) {
            const allFilled = peerData.items?.every(
              (item: EvaluationItem) => memberScores[item.id] !== undefined && memberScores[item.id] !== null
            );
            if (allFilled) {
              completedSet.add(member.id);
            }
          }
        });

        setPeerScores(loadedPeerScores);
        setCompletedPeers(completedSet);

        // 6. 평가 상태 로드
        const statusRes = await fetch(`/api/evaluation/status?period_id=${periodData.period.id}`);
        const statusData = await statusRes.json();
        if (statusData.status?.final_comment) {
          setFinalComment(statusData.status.final_comment);
        }
      } catch (err) {
        console.error("데이터 로드 오류:", err);
        setError("데이터를 불러오는 중 오류가 발생했습니다.");
      } finally {
        setIsLoading(false);
      }
    };

    loadInitialData();
  }, [currentUser.department_id, setError]);

  // 점수 변경 핸들러
  const handleSelfScoreChange = (itemId: string, value: string) => {
    const numValue = value === "" ? null : Math.min(5, Math.max(0, parseFloat(value)));
    setSelfScores((prev) => ({ ...prev, [itemId]: numValue }));
  };

  const handlePeerScoreChange = (evaluateeId: string, itemId: string, value: string) => {
    const numValue = value === "" ? null : Math.min(5, Math.max(0, parseFloat(value)));
    setPeerScores((prev) => ({
      ...prev,
      [evaluateeId]: {
        ...(prev[evaluateeId] || {}),
        [itemId]: numValue,
      },
    }));
  };

  // 점수 계산
  const calcIndividualTotal = useCallback(() => {
    const allItems = [...commonItems, ...typeItems];
    return allItems.reduce((sum, item) => sum + (selfScores[item.id] || 0), 0);
  }, [commonItems, typeItems, selfScores]);

  const handlePrint = () => {
    if (!period) return;
    const allItems = [...commonItems, ...typeItems];
    const selfTotal = calcIndividualTotal();
    const html = generateEmployeePrintHTML({
      periodTitle: period.title,
      startDate: period.start_date,
      endDate: period.end_date,
      userName: currentUser.name,
      departmentName: currentUser.department_name || "미지정",
      items: allItems,
      selfScores,
      selfTotal,
      finalComment,
    });
    printHTML(html);
  };

  // 저장 핸들러
  const handleSaveSelfEvaluation = async () => {
    if (!period) return;

    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const allItems = [...commonItems, ...typeItems];
      const evaluations = allItems.map((item) => ({
        item_id: item.id,
        self_score: selfScores[item.id] ?? null,
      }));

      const res = await fetch("/api/evaluation/self-evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ period_id: period.id, evaluations }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "저장에 실패했습니다");
      }

      await fetch("/api/evaluation/status", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period_id: period.id,
          self_eval_completed: true,
          final_comment: finalComment,
        }),
      });

      setSuccessMessage("본인 평가가 저장되었습니다.");
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장에 실패했습니다");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSavePeerEvaluation = async (evaluateeId: string) => {
    if (!period) return;

    const memberScores = peerScores[evaluateeId] || {};
    const missingItems = peerItems.filter(
      (item) => memberScores[item.id] === undefined || memberScores[item.id] === null
    );

    if (missingItems.length > 0) {
      setError(`모든 평가 항목을 입력해주세요. (${missingItems.length}개 항목 미입력)`);
      return;
    }

    setIsSaving(true);
    setError(null);
    setSuccessMessage(null);

    try {
      const evaluations = peerItems.map((item) => ({
        item_id: item.id,
        score: memberScores[item.id],
      }));

      const res = await fetch("/api/evaluation/peer-evaluations", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          period_id: period.id,
          evaluatee_id: evaluateeId,
          evaluations,
        }),
      });

      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error || "저장에 실패했습니다");
      }

      setCompletedPeers((prev) => new Set(prev).add(evaluateeId));

      const newCompletedSet = new Set(completedPeers).add(evaluateeId);
      const allCompleted = teamMembers.every((m) => newCompletedSet.has(m.id));

      if (allCompleted) {
        await fetch("/api/evaluation/status", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ period_id: period.id, peer_eval_completed: true }),
        });
      }

      const member = teamMembers.find((m) => m.id === evaluateeId);
      setSuccessMessage(`${member?.name}님에 대한 다면평가가 저장되었습니다.`);
      setTimeout(() => setSuccessMessage(null), 3000);
    } catch (err) {
      setError(err instanceof Error ? err.message : "저장에 실패했습니다");
    } finally {
      setIsSaving(false);
    }
  };

  const handleSaveAllPeerEvaluations = async () => {
    const incompletePeers = teamMembers.filter((m) => !completedPeers.has(m.id));

    if (incompletePeers.length > 0) {
      const reallyIncomplete = incompletePeers.filter((m) => {
        const memberScores = peerScores[m.id] || {};
        return peerItems.some(
          (item) => memberScores[item.id] === undefined || memberScores[item.id] === null
        );
      });

      if (reallyIncomplete.length > 0) {
        const names = reallyIncomplete.map((m) => m.name).join(", ");
        setError(`'${names}'님의 다면평가를 완료해주세요.`);
        return;
      }

      for (const member of incompletePeers) {
        await handleSavePeerEvaluation(member.id);
      }
    }

    setSuccessMessage("모든 다면평가가 저장되었습니다.");
    setTimeout(() => setSuccessMessage(null), 3000);
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500">로딩 중...</div>
      </div>
    );
  }

  if (!period) {
    return (
      <div className="flex flex-col items-center justify-center min-h-screen gap-4">
        <AlertCircle className="w-16 h-16 text-gray-400" />
        <h2 className="text-xl font-bold text-gray-700">평가 기간이 아닙니다</h2>
        <p className="text-gray-500">현재 진행 중인 평가 기간이 없습니다.</p>
      </div>
    );
  }

  return (
    <div className="p-4 md:p-8 bg-gray-100 min-h-screen">
      {/* 알림 */}
      {error && (
        <div className="max-w-[210mm] mx-auto mb-4 p-4 bg-red-50 border border-red-200 text-red-700 rounded-lg flex items-center gap-2">
          <AlertCircle className="w-5 h-5 flex-shrink-0" />
          <span>{error}</span>
          <button onClick={() => setError(null)} className="ml-auto text-red-500 hover:text-red-700">
            &times;
          </button>
        </div>
      )}
      {successMessage && (
        <div className="max-w-[210mm] mx-auto mb-4 p-4 bg-green-50 border border-green-200 text-green-700 rounded-lg flex items-center gap-2">
          <CheckCircle className="w-5 h-5 flex-shrink-0" />
          <span>{successMessage}</span>
        </div>
      )}

      {/* 컨트롤 바 */}
      <div className="max-w-[210mm] mx-auto mb-6 flex flex-col md:flex-row justify-between items-center gap-4 print:hidden">
        <div className="flex bg-white rounded-lg p-1 shadow-sm border">
          <button
            onClick={() => setActiveTab("self")}
            className={`px-4 py-2 rounded font-medium flex items-center gap-2 transition-colors ${
              activeTab === "self" ? "bg-blue-600 text-white shadow" : "text-slate-500 hover:bg-slate-100"
            }`}
          >
            <ClipboardList className="w-4 h-4" />
            본인 평가
          </button>
          <button
            onClick={() => setActiveTab("peer")}
            className={`px-4 py-2 rounded font-medium flex items-center gap-2 transition-colors ${
              activeTab === "peer" ? "bg-indigo-600 text-white shadow" : "text-slate-500 hover:bg-slate-100"
            }`}
          >
            <Users className="w-4 h-4" />
            다면 평가
            {teamMembers.length > 0 && (
              <span
                className={`text-xs px-1.5 py-0.5 rounded ${
                  completedPeers.size === teamMembers.length
                    ? "bg-green-100 text-green-700"
                    : "bg-orange-100 text-orange-700"
                }`}
              >
                {completedPeers.size}/{teamMembers.length}
              </span>
            )}
          </button>
        </div>

        <div className="flex gap-2">
          <div className="bg-blue-50 text-blue-800 px-3 py-2 rounded text-xs font-bold flex items-center border border-blue-200">
            항목당 5점 만점
          </div>
          <button
            onClick={handlePrint}
            className="flex items-center gap-2 bg-slate-800 text-white px-6 py-2 rounded shadow hover:bg-slate-700 transition-colors"
          >
            <Printer className="w-5 h-5" />
            인쇄
          </button>
        </div>
      </div>

      {/* 메인 폼 */}
      <div className="max-w-[210mm] mx-auto bg-white shadow-lg p-6 md:p-10 print:shadow-none print:p-4">
        {/* 헤더 */}
        <header className="border-b-2 border-slate-800 pb-2 mb-4">
          <div className="flex justify-between items-end">
            <div>
              <h1 className="text-2xl font-bold text-slate-900">{period.title}</h1>
              <p className="text-slate-500 text-sm mt-1">
                부서: <span className="font-bold text-blue-700 text-lg">{currentUser.department_name || "알 수 없음"}</span>
              </p>
            </div>
            <div className="text-right">
              <div className="text-xs text-slate-400">Creative Manufacturer</div>
              <div className="font-bold text-xl tracking-wide text-slate-700">DIGIWOOD</div>
            </div>
          </div>
        </header>

        {/* 개인 정보 */}
        <div className="overflow-x-auto mb-4">
          <table className="w-full border-collapse border border-slate-300 text-sm min-w-[400px]">
            <tbody>
              <tr>
                <td className="bg-slate-100 border p-2 w-20 font-bold text-center">성 명</td>
                <td className="border p-2 font-bold">{currentUser.name}</td>
                <td className="bg-slate-100 border p-2 w-20 font-bold text-center">평가기간</td>
                <td className="border p-2">
                  {period.start_date} ~ {period.end_date}
                </td>
              </tr>
            </tbody>
          </table>
        </div>

        {/* 본인 평가 탭 */}
        {activeTab === "self" && (
          <>
            <div className="mb-6">
              <div className="flex justify-between items-end mb-2">
                <h3 className="font-bold text-base flex items-center gap-2">
                  <span className="bg-slate-800 text-white w-6 h-6 rounded-full flex justify-center items-center text-xs">1</span>
                  개인 직무 평가 (70점)
                </h3>
                <span className="text-xs text-slate-500">* 5:탁월, 4:우수, 3:보통, 2:미흡, 1:부족</span>
              </div>

              <div className="overflow-x-auto">
              <table className="w-full border-collapse border border-slate-300 text-sm min-w-[600px]">
                <thead className="bg-slate-100">
                  <tr>
                    <th className="border p-2 w-10 text-center">No</th>
                    <th className="border p-2 w-16 text-center">구분</th>
                    <th className="border p-2 w-28 text-center">평가 항목</th>
                    <th className="border p-2 text-center">평가 기준</th>
                    <th className="border p-2 w-12 text-center">배점</th>
                    <th className="border p-2 w-16 text-center bg-green-50 text-green-800">본인</th>
                  </tr>
                </thead>
                <tbody>
                  {commonItems.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="border p-2 text-center text-slate-400">{idx + 1}</td>
                      <td className="border p-2 text-center font-bold text-slate-600 bg-slate-50">공통</td>
                      <td className="border p-2 font-bold text-slate-700">{item.item_name}</td>
                      <td className="border p-2 text-slate-500 text-xs">{item.item_description}</td>
                      <td className="border p-2 text-center text-slate-400">5</td>
                      <td className="border p-1">
                        <input
                          type="number"
                          min="0"
                          max="5"
                          step="0.5"
                          value={selfScores[item.id] ?? ""}
                          onChange={(e) => handleSelfScoreChange(item.id, e.target.value)}
                          className="w-full text-center border-0 bg-green-50 p-1 font-bold text-green-700 focus:outline-none focus:ring-2 focus:ring-green-300 rounded"
                          placeholder="0"
                        />
                      </td>
                    </tr>
                  ))}
                  {typeItems.map((item, idx) => (
                    <tr key={item.id}>
                      <td className="border p-2 text-center text-slate-400">{commonItems.length + idx + 1}</td>
                      <td className="border p-2 text-center font-bold text-blue-900 bg-blue-50">직무</td>
                      <td className="border p-2 font-bold text-slate-700">{item.item_name}</td>
                      <td className="border p-2 text-slate-500 text-xs">{item.item_description}</td>
                      <td className="border p-2 text-center text-slate-400">5</td>
                      <td className="border p-1">
                        <input
                          type="number"
                          min="0"
                          max="5"
                          step="0.5"
                          value={selfScores[item.id] ?? ""}
                          onChange={(e) => handleSelfScoreChange(item.id, e.target.value)}
                          className="w-full text-center border-0 bg-green-50 p-1 font-bold text-green-700 focus:outline-none focus:ring-2 focus:ring-green-300 rounded"
                          placeholder="0"
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr className="bg-slate-50 font-bold">
                    <td colSpan={5} className="border p-2 text-right pr-4">소계 (70점 만점)</td>
                    <td className="border p-2 text-center text-green-700">{calcIndividualTotal().toFixed(1)}</td>
                  </tr>
                </tfoot>
              </table>
              </div>
            </div>

            <div className="border-t-2 border-slate-800 pt-4">
              <div className="flex flex-col md:flex-row justify-between items-start gap-4">
                <div className="flex-1 w-full">
                  <h4 className="font-bold mb-2 text-sm">종합 의견</h4>
                  <textarea
                    value={finalComment}
                    onChange={(e) => setFinalComment(e.target.value)}
                    className="w-full h-36 border border-slate-300 rounded p-3 text-sm bg-slate-50 resize-none focus:border-blue-500 focus:outline-none"
                    placeholder={`올해 성과에 대한 자기 평가와 차년도 목표를 작성하세요.

1) 올해 잘한 성과
 -
 -
2) 내년 목표
 -
 - `}
                  />
                </div>
                <div className="w-full md:w-56 bg-slate-100 p-4 rounded border border-slate-200">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-sm font-bold text-slate-600">본인 평가 합계</span>
                    <span className="text-2xl font-bold text-blue-800">{calcIndividualTotal().toFixed(1)}</span>
                  </div>
                  <div className="text-xs text-right text-slate-500 mb-4">(70점 만점)</div>
                  <button
                    onClick={handleSaveSelfEvaluation}
                    disabled={isSaving}
                    className="w-full py-2 bg-blue-600 text-white rounded font-bold hover:bg-blue-700 transition-colors disabled:bg-gray-400"
                  >
                    {isSaving ? "저장 중..." : "본인 평가 저장"}
                  </button>
                </div>
              </div>
            </div>
          </>
        )}

        {/* 다면 평가 탭 */}
        {activeTab === "peer" && (
          <div className="mb-4">
            <h3 className="font-bold text-base flex items-center gap-2 mb-4">
              <span className="bg-indigo-600 text-white w-6 h-6 rounded-full flex justify-center items-center text-xs">2</span>
              다면 평가 (동료 평가)
            </h3>

            {teamMembers.length === 0 ? (
              <div className="text-center py-8 text-slate-500">같은 부서에 평가할 팀원이 없습니다.</div>
            ) : (
              <>
                <div className="flex flex-wrap gap-2 mb-4">
                  {teamMembers.map((member) => (
                    <button
                      key={member.id}
                      onClick={() => setSelectedPeer(member.id)}
                      className={`px-4 py-2 rounded-lg font-medium transition-all flex items-center gap-2 ${
                        selectedPeer === member.id
                          ? "bg-indigo-600 text-white shadow"
                          : completedPeers.has(member.id)
                          ? "bg-green-100 text-green-700 border border-green-300"
                          : "bg-slate-100 text-slate-600 hover:bg-slate-200"
                      }`}
                    >
                      {member.name}
                      <span className="text-xs opacity-70">{member.position}</span>
                      {completedPeers.has(member.id) && <CheckCircle className="w-4 h-4 text-green-600" />}
                    </button>
                  ))}
                </div>

                {selectedPeer && (
                  <div className="border border-indigo-200 rounded-lg p-4 bg-indigo-50/30">
                    <h4 className="font-bold text-lg mb-4 text-indigo-800">
                      {teamMembers.find((m) => m.id === selectedPeer)?.name}님 평가
                    </h4>

                    <div className="overflow-x-auto">
                    <table className="w-full border-collapse border border-slate-300 text-sm bg-white min-w-[500px]">
                      <thead className="bg-slate-100">
                        <tr>
                          <th className="border p-2 w-10 text-center">No</th>
                          <th className="border p-2 w-28 text-center">평가 항목</th>
                          <th className="border p-2 text-center">평가 기준</th>
                          <th className="border p-2 w-12 text-center">배점</th>
                          <th className="border p-2 w-20 text-center bg-indigo-50 text-indigo-800">점수</th>
                        </tr>
                      </thead>
                      <tbody>
                        {peerItems.map((item, idx) => (
                          <tr key={item.id}>
                            <td className="border p-2 text-center text-slate-400">{idx + 1}</td>
                            <td className="border p-2 font-bold text-slate-700">{item.item_name}</td>
                            <td className="border p-2 text-slate-500 text-xs">{item.item_description}</td>
                            <td className="border p-2 text-center text-slate-400">5</td>
                            <td className="border p-1">
                              <input
                                type="number"
                                min="0"
                                max="5"
                                step="0.5"
                                value={peerScores[selectedPeer]?.[item.id] ?? ""}
                                onChange={(e) => handlePeerScoreChange(selectedPeer, item.id, e.target.value)}
                                className="w-full text-center border-0 bg-indigo-50 p-1 font-bold text-indigo-700 focus:outline-none focus:ring-2 focus:ring-indigo-300 rounded"
                                placeholder="0"
                              />
                            </td>
                          </tr>
                        ))}
                      </tbody>
                      <tfoot>
                        <tr className="bg-slate-50 font-bold">
                          <td colSpan={4} className="border p-2 text-right pr-4">소계 (30점 만점)</td>
                          <td className="border p-2 text-center text-indigo-700">
                            {Object.values(peerScores[selectedPeer] || {})
                              .reduce((sum: number, score) => sum + (score || 0), 0)
                              .toFixed(1)}
                          </td>
                        </tr>
                      </tfoot>
                    </table>
                    </div>

                    <div className="flex justify-end mt-4">
                      <button
                        onClick={() => handleSavePeerEvaluation(selectedPeer)}
                        disabled={isSaving}
                        className="px-6 py-2 bg-indigo-600 text-white rounded font-bold hover:bg-indigo-700 transition-colors disabled:bg-gray-400"
                      >
                        {isSaving
                          ? "저장 중..."
                          : `${teamMembers.find((m) => m.id === selectedPeer)?.name}님 평가 저장`}
                      </button>
                    </div>
                  </div>
                )}

                <div className="mt-6 pt-4 border-t border-slate-200">
                  <div className="flex justify-between items-center">
                    <div className="text-sm text-slate-600">
                      <span className="font-bold">{completedPeers.size}</span> / {teamMembers.length} 명 평가 완료
                    </div>
                    <button
                      onClick={handleSaveAllPeerEvaluations}
                      disabled={isSaving || completedPeers.size === teamMembers.length}
                      className={`px-6 py-2 rounded font-bold transition-colors ${
                        completedPeers.size === teamMembers.length
                          ? "bg-green-600 text-white"
                          : "bg-orange-500 text-white hover:bg-orange-600"
                      } disabled:bg-gray-400`}
                    >
                      {completedPeers.size === teamMembers.length ? "모든 다면평가 완료" : "미완료 평가 저장하기"}
                    </button>
                  </div>
                </div>
              </>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
