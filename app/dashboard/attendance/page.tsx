"use client";

import { useState, useEffect } from "react";
import { Trash2, Plus, ChevronLeft, ChevronRight, ClipboardCheck } from "lucide-react";
import AttendanceLogModal from "@/components/AttendanceLogModal";
import OvertimeRequestModal from "@/components/OvertimeRequestModal";
import OvertimeApprovalModal from "@/components/OvertimeApprovalModal";
import type { AttendanceLog } from "@/types/attendance";
import type { OvertimeRequest } from "@/types/overtime";
import type { Employee } from "@/types/employee";
import type { Workplace } from "@/types/workplace";
import type { Department } from "@/types/department";
import {
  getAttendanceLogs,
  createAttendanceLog,
  updateAttendanceLog,
  deleteAttendanceLog,
  deleteAttendanceLogs,
  getOvertimeRequests,
  createOvertimeRequest,
  updateOvertimeRequest,
  deleteOvertimeRequest,
  deleteOvertimeRequests,
  getEmployees,
  getWorkplaces,
  getDepartments,
} from "@/lib/api/client";
import { getOvertimePeriod, getCurrentKSTDate, getCurrentKSTTime, getPayrollMonth } from "@/lib/utils/payrollDate";
import { getHolidayNames } from "@/lib/utils/holidays";
import { filterApprovedOvertimes } from "./overtime-utils";

export default function AttendancePage() {
  const [activeTab, setActiveTab] = useState<"attendance" | "overtime" | "overtimeStatus" | "allOvertimeStatus">("attendance");
  const [attendanceLogs, setAttendanceLogs] = useState<AttendanceLog[]>([]);
  const [overtimeRequests, setOvertimeRequests] = useState<OvertimeRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [workplaces, setWorkplaces] = useState<Workplace[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [isOvertimeModalOpen, setIsOvertimeModalOpen] = useState(false);
  const [isOvertimeApprovalModalOpen, setIsOvertimeApprovalModalOpen] = useState(false);
  const [selectedLog, setSelectedLog] = useState<AttendanceLog | null>(null);
  const [selectedOvertimeRequest, setSelectedOvertimeRequest] = useState<OvertimeRequest | null>(null);
  const [selectedApprovalRequest, setSelectedApprovalRequest] = useState<OvertimeRequest | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedOvertimeIds, setSelectedOvertimeIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);
  const [currentUserId, setCurrentUserId] = useState<string | null>(null);
  const [selectedYear, setSelectedYear] = useState(new Date().getFullYear());
  const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth() + 1); // 1-12
  // 전직원 연장근로 현황 탭 전용 (급여 기간 기준)
  const [allOvertimeYear, setAllOvertimeYear] = useState(new Date().getFullYear());
  const [allOvertimeMonth, setAllOvertimeMonth] = useState(new Date().getMonth() + 1);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>("all");
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("all");
  const [allOvertimeInitialSet, setAllOvertimeInitialSet] = useState(false);

  // 전직원 연장근로 현황 탭: 집계 기간 (급여 마감 기준)
  const [overtimePeriod, setOvertimePeriod] = useState<{
    startDate: string;
    endDate: string;
    payday: string;
  } | null>(null);

  // 연장근로 현황 탭(개인): 집계 기간
  const [myOvertimePeriod, setMyOvertimePeriod] = useState<{
    startDate: string;
    endDate: string;
    payday: string;
  } | null>(null);

  // 공휴일 데이터
  const [holidays, setHolidays] = useState<Map<string, string>>(new Map());

  // 현재 사용자의 부서 정보 (employees에서 찾아서 사용)
  const currentUserEmployee = employees.find((emp) => emp.id === currentUserId);
  const currentUserDepartmentId = currentUserEmployee?.department_id || "";

  // 현재 사용자 권한 조회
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

  // 전직원 연장근로 현황 탭: 초기 급여 월 설정 (현재 날짜가 속한 급여 주기)
  useEffect(() => {
    if (!allOvertimeInitialSet) {
      const setInitialPayrollMonth = async () => {
        try {
          const today = getCurrentKSTDate();
          const payrollMonth = await getPayrollMonth(today);
          setAllOvertimeYear(payrollMonth.year);
          setAllOvertimeMonth(payrollMonth.month);
          setAllOvertimeInitialSet(true);
        } catch (error) {
          console.error("초기 급여 월 설정 실패:", error);
          setAllOvertimeInitialSet(true);
        }
      };
      setInitialPayrollMonth();
    }
  }, [allOvertimeInitialSet]);

  // 권한에 따른 초기 부서 필터 설정 (employees 로드 후)
  useEffect(() => {
    if (employees.length > 0 && userRole) {
      if (userRole === "super_admin") {
        setSelectedDepartmentId("all");
      } else {
        setSelectedDepartmentId(currentUserDepartmentId);
      }
      setSelectedEmployeeId("all");
    }
  }, [employees, userRole, currentUserDepartmentId]);

  // 전직원 연장근로 현황 탭: 선택된 연월의 연장근로 집계 기간 계산
  useEffect(() => {
    const calculatePeriod = async () => {
      try {
        const period = await getOvertimePeriod(allOvertimeYear, allOvertimeMonth);
        setOvertimePeriod(period);
      } catch (error) {
        console.error("집계 기간 계산 실패:", error);
      }
    };
    calculatePeriod();
  }, [allOvertimeYear, allOvertimeMonth]);

  // 연장근로 현황 탭(개인): 선택된 연월의 집계 기간 계산
  useEffect(() => {
    const calculatePeriod = async () => {
      try {
        const period = await getOvertimePeriod(selectedYear, selectedMonth);
        setMyOvertimePeriod(period);
      } catch (error) {
        console.error("개인 집계 기간 계산 실패:", error);
      }
    };
    calculatePeriod();
  }, [selectedYear, selectedMonth]);

  // 전직원 연장근로 현황 탭: 선택된 연도의 공휴일 로드
  useEffect(() => {
    const loadHolidays = async () => {
      try {
        const holidayNames = await getHolidayNames(allOvertimeYear);
        setHolidays(holidayNames);
      } catch (error) {
        console.error("공휴일 로드 실패:", error);
      }
    };
    loadHolidays();
  }, [allOvertimeYear]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [logs, emps, places, depts, overtime] = await Promise.all([
        getAttendanceLogs(),
        getEmployees(),
        getWorkplaces(),
        getDepartments(),
        getOvertimeRequests(),
      ]);
      setAttendanceLogs(logs);
      setEmployees(emps);
      setWorkplaces(places);
      setDepartments(depts);
      setOvertimeRequests(overtime);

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
        await deleteAttendanceLog(id);
        setAttendanceLogs(attendanceLogs.filter((log) => log.id !== id));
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
        await deleteAttendanceLogs(selectedIds);
        setAttendanceLogs(attendanceLogs.filter((log) => !selectedIds.includes(log.id)));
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
    if (selectedIds.length === filteredAttendanceLogs.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredAttendanceLogs.map((log) => log.id));
    }
  };

  const handleSave = async (log: Omit<AttendanceLog, "id">) => {
    try {
      if (selectedLog) {
        const updated = await updateAttendanceLog(selectedLog.id, log);
        setAttendanceLogs(
          attendanceLogs.map((l) => (l.id === selectedLog.id ? updated : l))
        );
      } else {
        const created = await createAttendanceLog(log);
        setAttendanceLogs([created, ...attendanceLogs]);
      }
      setIsModalOpen(false);
      setSelectedLog(null);
    } catch (error) {
      console.error("저장 실패:", error);
      alert("저장에 실패했습니다.");
    }
  };

  // ============================================
  // 연장근로 관련 핸들러
  // ============================================

  const handleOvertimeDelete = async (id: string) => {
    if (confirm("정말 삭제하시겠습니까?")) {
      try {
        await deleteOvertimeRequest(id);
        setOvertimeRequests(overtimeRequests.filter((r) => r.id !== id));
      } catch (error) {
        console.error("삭제 실패:", error);
        alert("삭제에 실패했습니다.");
      }
    }
  };

  const handleOvertimeBulkDelete = async () => {
    if (selectedOvertimeIds.length === 0) {
      alert("삭제할 항목을 선택해주세요.");
      return;
    }
    if (confirm(`선택한 ${selectedOvertimeIds.length}개 항목을 삭제하시겠습니까?`)) {
      try {
        await deleteOvertimeRequests(selectedOvertimeIds);
        setOvertimeRequests(overtimeRequests.filter((r) => !selectedOvertimeIds.includes(r.id)));
        setSelectedOvertimeIds([]);
      } catch (error) {
        console.error("일괄 삭제 실패:", error);
        alert("삭제에 실패했습니다.");
      }
    }
  };

  const handleOvertimeCheckboxChange = (id: string) => {
    setSelectedOvertimeIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleOvertimeSelectAll = () => {
    if (selectedOvertimeIds.length === filteredOvertimeRequests.length) {
      setSelectedOvertimeIds([]);
    } else {
      setSelectedOvertimeIds(filteredOvertimeRequests.map((r) => r.id));
    }
  };

  const handleOvertimeSave = async (request: Omit<OvertimeRequest, "id">) => {
    try {
      if (selectedOvertimeRequest) {
        const updated = await updateOvertimeRequest(selectedOvertimeRequest.id, request);
        setOvertimeRequests(
          overtimeRequests.map((r) => (r.id === selectedOvertimeRequest.id ? updated : r))
        );
      } else {
        const created = await createOvertimeRequest(request);
        setOvertimeRequests([created, ...overtimeRequests]);
      }
      setIsOvertimeModalOpen(false);
      setSelectedOvertimeRequest(null);
    } catch (error) {
      console.error("저장 실패:", error);
      alert("저장에 실패했습니다.");
    }
  };

  // 승인 권한 확인 함수
  const canApproveOvertime = (request: OvertimeRequest) => {
    const requester = employees.find((e) => e.id === request.user_id);
    if (!requester) return false;

    // 총괄책임자는 모든 승인요청 상태 처리 가능
    if (userRole === "super_admin") {
      return request.status === "승인요청";
    }

    // 관리자는 같은 부서의 user 신청만 처리 가능
    if (userRole === "manager") {
      return (
        request.status === "승인요청" &&
        requester.role === "user" &&
        requester.department_id === currentUserDepartmentId
      );
    }

    return false;
  };

  // 승인 처리
  const handleOvertimeApprove = async (requestId: string) => {
    await updateOvertimeRequest(requestId, { status: "승인" });
    setOvertimeRequests(
      overtimeRequests.map((r) =>
        r.id === requestId ? { ...r, status: "승인" as const, rejection_reason: null } : r
      )
    );
  };

  // 반려 처리
  const handleOvertimeReject = async (requestId: string, reason: string) => {
    await updateOvertimeRequest(requestId, { status: "반려", rejection_reason: reason });
    setOvertimeRequests(
      overtimeRequests.map((r) =>
        r.id === requestId ? { ...r, status: "반려" as const, rejection_reason: reason } : r
      )
    );
  };

  // 삭제 가능 여부 확인 함수 - 총괄책임자 또는 본인만 가능
  const canDeleteOvertime = (request: OvertimeRequest) => {
    if (userRole === "super_admin") return true;
    return request.user_id === currentUserId;
  };

  // 수정 가능 여부 확인 함수 - 총괄책임자 또는 본인만 가능
  const canEditOvertime = (request: OvertimeRequest) => {
    if (userRole === "super_admin") return true;
    return request.user_id === currentUserId;
  };

  const getEmployeeName = (userId: string) => {
    const emp = employees.find((e) => e.id === userId);
    return emp ? emp.name : "-";
  };

  const getWorkplaceName = (locationId: string | null) => {
    if (!locationId) return "-";
    const place = workplaces.find((w) => w.id === locationId);
    return place ? place.name : "-";
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "정상":
      case "승인":
        return "bg-green-100 text-green-800";
      case "지각":
      case "승인요청":
        return "bg-yellow-100 text-yellow-800";
      case "결근":
      case "반려":
        return "bg-red-100 text-red-800";
      case "휴가":
        return "bg-blue-100 text-blue-800";
      default:
        return "bg-gray-100 text-gray-800";
    }
  };

  // 월 이동 함수
  const handlePrevMonth = () => {
    if (selectedMonth === 1) {
      setSelectedYear((prev) => prev - 1);
      setSelectedMonth(12);
    } else {
      setSelectedMonth((prev) => prev - 1);
    }
  };

  const handleNextMonth = () => {
    if (selectedMonth === 12) {
      setSelectedYear((prev) => prev + 1);
      setSelectedMonth(1);
    } else {
      setSelectedMonth((prev) => prev + 1);
    }
  };

  // 전직원 연장근로 현황 탭 전용 월 이동
  const handleAllOvertimePrevMonth = () => {
    if (allOvertimeMonth === 1) {
      setAllOvertimeYear((prev) => prev - 1);
      setAllOvertimeMonth(12);
    } else {
      setAllOvertimeMonth((prev) => prev - 1);
    }
  };

  const handleAllOvertimeNextMonth = () => {
    if (allOvertimeMonth === 12) {
      setAllOvertimeYear((prev) => prev + 1);
      setAllOvertimeMonth(1);
    } else {
      setAllOvertimeMonth((prev) => prev + 1);
    }
  };

  // 연월별, 부서별, 직원별 필터링된 출퇴근 기록 (최신 날짜가 상단)
  const filteredAttendanceLogs = attendanceLogs
    .filter((log) => {
      // 연월 필터
      const logDate = new Date(log.date);
      const logYear = logDate.getFullYear();
      const logMonth = logDate.getMonth() + 1; // 1-12
      if (logYear !== selectedYear || logMonth !== selectedMonth) return false;

      // 직원 필터
      if (selectedEmployeeId !== "all" && log.user_id !== selectedEmployeeId) return false;

      // 부서 필터
      if (selectedDepartmentId === "all") return true;
      const employee = employees.find((emp) => emp.id === log.user_id);
      return employee?.department_id === selectedDepartmentId;
    })
    .sort((a, b) => {
      // date 기준 내림차순 정렬 (최신 날짜가 위로)
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

  // 연월별, 부서별, 직원별 필터링된 연장근로 신청 (최신 날짜가 상단)
  const filteredOvertimeRequests = overtimeRequests
    .filter((request) => {
      // 연월 필터
      const requestDate = new Date(request.date);
      const requestYear = requestDate.getFullYear();
      const requestMonth = requestDate.getMonth() + 1;
      if (requestYear !== selectedYear || requestMonth !== selectedMonth) return false;

      // 직원 필터
      if (selectedEmployeeId !== "all" && request.user_id !== selectedEmployeeId) return false;

      // 부서 필터
      if (selectedDepartmentId === "all") return true;
      const employee = employees.find((emp) => emp.id === request.user_id);
      return employee?.department_id === selectedDepartmentId;
    })
    .sort((a, b) => {
      // date 기준 내림차순 정렬 (최신 날짜가 위로)
      return new Date(b.date).getTime() - new Date(a.date).getTime();
    });

  // 선택 가능한 부서 목록 (권한에 따라)
  const availableDepartments = userRole === "super_admin"
    ? departments
    : departments.filter((dept) => dept.id === currentUserDepartmentId);

  // 선택 가능한 직원 목록 (부서 필터에 따라)
  const availableEmployees = employees
    .filter((emp) => {
      if (selectedDepartmentId === "all") return true;
      return emp.department_id === selectedDepartmentId;
    })
    .sort((a, b) => a.name.localeCompare(b.name));

  // 시간을 HH:MM 형식으로 포맷
  const formatTime = (time: string | null | undefined) => {
    if (!time) return "-";
    return time.substring(0, 5);
  };

  return (
    <div className="w-full h-full p-4 md:p-8 pt-16 md:pt-8">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex-1">
            <h1 className="text-lg md:text-2xl font-bold text-gray-800">출퇴근 관리</h1>
            <p className="text-sm md:text-base text-gray-600 mt-1">
              직원들의 출퇴근 기록을 관리합니다.
            </p>
          </div>
        </div>

        {/* 탭 영역 */}
        <div className="border-b border-gray-200">
          {/* 첫 번째 줄: 기본 탭들 */}
          <div className="flex gap-4 md:gap-8">
            <button
              onClick={() => setActiveTab("attendance")}
              className={`pb-3 px-1 text-sm md:text-base font-medium transition-colors relative whitespace-nowrap ${
                activeTab === "attendance"
                  ? "text-gray-900"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              출퇴근 관리
              {activeTab === "attendance" && (
                <div
                  className="absolute bottom-0 left-0 right-0 h-0.5"
                  style={{ backgroundColor: "var(--color-digiwood-green)" }}
                />
              )}
            </button>
            <button
              onClick={() => setActiveTab("overtime")}
              className={`pb-3 px-1 text-sm md:text-base font-medium transition-colors relative whitespace-nowrap ${
                activeTab === "overtime"
                  ? "text-gray-900"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              연장근로 관리
              {activeTab === "overtime" && (
                <div
                  className="absolute bottom-0 left-0 right-0 h-0.5"
                  style={{ backgroundColor: "var(--color-digiwood-green)" }}
                />
              )}
            </button>
            <button
              onClick={() => setActiveTab("overtimeStatus")}
              className={`pb-3 px-1 text-sm md:text-base font-medium transition-colors relative whitespace-nowrap ${
                activeTab === "overtimeStatus"
                  ? "text-gray-900"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              연장근로 현황
              {activeTab === "overtimeStatus" && (
                <div
                  className="absolute bottom-0 left-0 right-0 h-0.5"
                  style={{ backgroundColor: "var(--color-digiwood-green)" }}
                />
              )}
            </button>
          </div>

          {/* 두 번째 줄: 총괄책임자 전용 탭 */}
          {userRole === "super_admin" && (
            <div className="flex gap-4 md:gap-8 border-t border-gray-100 pt-2">
              <button
                onClick={() => setActiveTab("allOvertimeStatus")}
                className={`pb-3 px-1 text-sm md:text-base font-medium transition-colors relative whitespace-nowrap ${
                  activeTab === "allOvertimeStatus"
                    ? "text-gray-900"
                    : "text-gray-500 hover:text-gray-700"
                }`}
              >
                전직원 연장근로 현황
                {activeTab === "allOvertimeStatus" && (
                  <div
                    className="absolute bottom-0 left-0 right-0 h-0.5"
                    style={{ backgroundColor: "var(--color-digiwood-green)" }}
                  />
                )}
              </button>
            </div>
          )}
        </div>

        {/* 출퇴근 관리 탭 */}
        {activeTab === "attendance" && (
          <>
            {/* 헤더 버튼 */}
            <div className="flex justify-end">
              {userRole === "super_admin" && (
                <button
                  onClick={() => {
                    setSelectedLog(null);
                    setIsModalOpen(true);
                  }}
                  className="flex items-center justify-center gap-2 px-3 md:px-4 py-2 text-white rounded-lg hover:opacity-90 transition text-sm md:text-base flex-shrink-0"
                  style={{ backgroundColor: "var(--color-digiwood-green)" }}
                >
                  <Plus size={18} />
                  <span className="font-medium">출퇴근 기록 추가</span>
                </button>
              )}
            </div>

            {/* 필터 영역 */}
            <div className="flex flex-wrap items-center gap-4">
              {/* 연월 선택 */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrevMonth}
                  className="p-1 hover:bg-gray-100 rounded transition"
                >
                  <ChevronLeft size={20} className="text-gray-600" />
                </button>
                <span className="text-sm font-medium text-gray-700 min-w-[100px] text-center">
                  {selectedYear}년 {selectedMonth}월
                </span>
                <button
                  onClick={handleNextMonth}
                  className="p-1 hover:bg-gray-100 rounded transition"
                >
                  <ChevronRight size={20} className="text-gray-600" />
                </button>
              </div>

              {/* 부서 선택 */}
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">조직:</label>
                {userRole === "super_admin" ? (
                  <select
                    value={selectedDepartmentId}
                    onChange={(e) => {
                      setSelectedDepartmentId(e.target.value);
                      setSelectedEmployeeId("all");
                    }}
                    className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="all">전체</option>
                    {availableDepartments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-gray-100 text-gray-500">
                    {departments.find((d) => d.id === currentUserDepartmentId)?.name || "로딩 중..."}
                  </div>
                )}
              </div>

              {/* 직원 선택 */}
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">직원:</label>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="all">전체</option>
                  {availableEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>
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
                              selectedIds.length === filteredAttendanceLogs.length &&
                              filteredAttendanceLogs.length > 0
                            }
                            onChange={handleSelectAll}
                            className="w-4 h-4 cursor-pointer"
                          />
                        </th>
                      )}
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        날짜
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        직원명
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        출근 시간
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        퇴근 시간
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        상태
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        출근 장소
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
                    ) : filteredAttendanceLogs.length === 0 ? (
                      <tr>
                        <td colSpan={userRole === "super_admin" ? 8 : 6} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                          등록된 출퇴근 기록이 없습니다.
                        </td>
                      </tr>
                    ) : (
                      filteredAttendanceLogs.map((log) => (
                        <tr
                          key={log.id}
                          className="border-b border-gray-100 hover:bg-gray-50 transition"
                        >
                          {userRole === "super_admin" && (
                            <td className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                              <input
                                type="checkbox"
                                checked={selectedIds.includes(log.id)}
                                onChange={() => handleCheckboxChange(log.id)}
                                className="w-4 h-4 cursor-pointer"
                              />
                            </td>
                          )}
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-center whitespace-nowrap">
                            {userRole === "super_admin" ? (
                              <button
                                onClick={() => {
                                  setSelectedLog(log);
                                  setIsModalOpen(true);
                                }}
                                className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline"
                              >
                                {log.date}
                              </button>
                            ) : (
                              <span className="text-sm font-medium text-gray-800">
                                {log.date}
                              </span>
                            )}
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 text-center whitespace-nowrap">
                            {getEmployeeName(log.user_id)}
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 text-center whitespace-nowrap">
                            {log.clock_in || "-"}
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 text-center whitespace-nowrap">
                            {log.clock_out || "-"}
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-center whitespace-nowrap">
                            <span
                              className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${getStatusBadgeClass(
                                log.status
                              )}`}
                            >
                              {log.status}
                            </span>
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 text-center whitespace-nowrap">
                            {getWorkplaceName(log.check_in_location_id)}
                          </td>
                          {userRole === "super_admin" && (
                            <td className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                              <button
                                onClick={() => handleDelete(log.id)}
                                className="p-1 text-red-600 hover:bg-red-50 rounded transition"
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
          </>
        )}

        {/* 연장근로 관리 탭 */}
        {activeTab === "overtime" && (
          <>
            {/* 헤더 버튼 */}
            <div className="flex justify-end">
              <button
                onClick={() => {
                  setSelectedOvertimeRequest(null);
                  setIsOvertimeModalOpen(true);
                }}
                className="flex items-center justify-center gap-2 px-3 md:px-4 py-2 text-white rounded-lg hover:opacity-90 transition text-sm md:text-base flex-shrink-0"
                style={{ backgroundColor: "var(--color-digiwood-green)" }}
              >
                <Plus size={18} />
                <span className="font-medium">연장근로 신청</span>
              </button>
            </div>

            {/* 필터 영역 */}
            <div className="flex flex-wrap items-center gap-4">
              {/* 연월 선택 */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrevMonth}
                  className="p-1 hover:bg-gray-100 rounded transition"
                >
                  <ChevronLeft size={20} className="text-gray-600" />
                </button>
                <span className="text-sm font-medium text-gray-700 min-w-[100px] text-center">
                  {selectedYear}년 {selectedMonth}월
                </span>
                <button
                  onClick={handleNextMonth}
                  className="p-1 hover:bg-gray-100 rounded transition"
                >
                  <ChevronRight size={20} className="text-gray-600" />
                </button>
              </div>

              {/* 부서 선택 */}
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">조직:</label>
                {userRole === "super_admin" ? (
                  <select
                    value={selectedDepartmentId}
                    onChange={(e) => {
                      setSelectedDepartmentId(e.target.value);
                      setSelectedEmployeeId("all");
                    }}
                    className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    <option value="all">전체</option>
                    {availableDepartments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                ) : (
                  <div className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg bg-gray-100 text-gray-500">
                    {departments.find((d) => d.id === currentUserDepartmentId)?.name || "로딩 중..."}
                  </div>
                )}
              </div>

              {/* 직원 선택 */}
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">직원:</label>
                <select
                  value={selectedEmployeeId}
                  onChange={(e) => setSelectedEmployeeId(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="all">전체</option>
                  {availableEmployees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name}
                    </option>
                  ))}
                </select>
              </div>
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
                              selectedOvertimeIds.length === filteredOvertimeRequests.length &&
                              filteredOvertimeRequests.length > 0
                            }
                            onChange={handleOvertimeSelectAll}
                            className="w-4 h-4 cursor-pointer"
                          />
                        </th>
                      )}
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap w-[80px]">
                        상태
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        신청자
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        날짜
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        시간
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        연장시간
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap w-[120px]">
                        사유
                      </th>
                      <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                        작업
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {loading ? (
                      <tr>
                        <td colSpan={userRole === "super_admin" ? 8 : 7} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                          로딩 중...
                        </td>
                      </tr>
                    ) : filteredOvertimeRequests.length === 0 ? (
                      <tr>
                        <td colSpan={userRole === "super_admin" ? 8 : 7} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                          등록된 연장근로 신청이 없습니다.
                        </td>
                      </tr>
                    ) : (
                      filteredOvertimeRequests.map((request) => (
                        <tr
                          key={request.id}
                          className="border-b border-gray-100 hover:bg-gray-50 transition"
                        >
                          {userRole === "super_admin" && (
                            <td className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                              <input
                                type="checkbox"
                                checked={selectedOvertimeIds.includes(request.id)}
                                onChange={() => handleOvertimeCheckboxChange(request.id)}
                                className="w-4 h-4 cursor-pointer"
                              />
                            </td>
                          )}
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              <span
                                className={`inline-block px-1.5 py-0.5 text-xs font-medium rounded text-center whitespace-nowrap ${getStatusBadgeClass(
                                  request.status
                                )}`}
                              >
                                {request.status}
                              </span>
                              {canApproveOvertime(request) && (
                                <button
                                  onClick={() => {
                                    setSelectedApprovalRequest(request);
                                    setIsOvertimeApprovalModalOpen(true);
                                  }}
                                  className="p-1 text-blue-600 hover:bg-blue-50 rounded transition"
                                  title="승인/반려"
                                >
                                  <ClipboardCheck size={14} />
                                </button>
                              )}
                            </div>
                            {request.status === "반려" && request.rejection_reason && (
                              <span
                                className="text-xs text-red-500 max-w-[120px] truncate block"
                                title={request.rejection_reason}
                              >
                                사유: {request.rejection_reason}
                              </span>
                            )}
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                            {canEditOvertime(request) ? (
                              <button
                                onClick={() => {
                                  setSelectedOvertimeRequest(request);
                                  setIsOvertimeModalOpen(true);
                                }}
                                className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline whitespace-nowrap"
                              >
                                {getEmployeeName(request.user_id)}
                              </button>
                            ) : (
                              <span className="text-sm text-gray-700 whitespace-nowrap">
                                {getEmployeeName(request.user_id)}
                              </span>
                            )}
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 whitespace-nowrap text-center">
                            {request.date}
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-gray-700 whitespace-nowrap text-center">
                            {formatTime(request.start_time)} ~ {formatTime(request.end_time)}
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-blue-600 font-medium text-center whitespace-nowrap">
                            {request.hours}시간
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 max-w-[120px] text-center">
                            <span
                              className="text-sm text-gray-700 truncate block"
                              title={request.reason}
                            >
                              {request.reason}
                            </span>
                          </td>
                          <td className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                            <div className="flex items-center justify-center gap-1">
                              {canDeleteOvertime(request) ? (
                                <button
                                  onClick={() => handleOvertimeDelete(request.id)}
                                  className="p-1.5 text-red-600 hover:bg-red-50 rounded transition"
                                  title="삭제"
                                >
                                  <Trash2 size={16} />
                                </button>
                              ) : (
                                <span className="text-gray-300">-</span>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>

              {userRole === "super_admin" && selectedOvertimeIds.length > 0 && (
                <div className="p-4 border-t border-gray-200 bg-gray-50">
                  <button
                    onClick={handleOvertimeBulkDelete}
                    className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
                  >
                    <Trash2 size={16} />
                    <span className="text-sm font-medium">
                      선택 항목 삭제 ({selectedOvertimeIds.length}개)
                    </span>
                  </button>
                </div>
              )}
            </div>
          </>
        )}

        {/* 전직원 연장근로 현황 탭 (총괄책임자 전용) */}
        {activeTab === "allOvertimeStatus" && userRole === "super_admin" && (
          <div className="space-y-4">
            {/* 집계 기간 안내 */}
            {overtimePeriod && (
              <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
                <div className="flex items-center justify-between flex-wrap gap-2">
                  <div>
                    <div className="text-sm font-medium text-blue-800">
                      📅 {allOvertimeYear}년 {allOvertimeMonth}월 급여 집계 기간
                    </div>
                    <div className="text-xs text-blue-600 mt-1">
                      {overtimePeriod.startDate} ~ {overtimePeriod.endDate} (월급일: {overtimePeriod.payday})
                    </div>
                  </div>
                  <div className="text-xs text-blue-500">
                    * 승인되고 종료시간이 지난 연장근로만 집계됩니다
                  </div>
                </div>
                <div className="mt-2 text-xs text-blue-700">
                  💡 아래 달력은 이 기간의 날짜만 표시됩니다
                </div>
              </div>
            )}

            {/* 필터 영역 */}
            <div className="flex flex-wrap items-center gap-4">
              {/* 연월 선택 */}
              <div className="flex items-center gap-2">
                <button
                  onClick={handleAllOvertimePrevMonth}
                  className="p-1 hover:bg-gray-100 rounded transition"
                >
                  <ChevronLeft size={20} className="text-gray-600" />
                </button>
                <span className="text-sm font-medium text-gray-700 min-w-[100px] text-center">
                  {allOvertimeYear}년 {allOvertimeMonth}월
                </span>
                <button
                  onClick={handleAllOvertimeNextMonth}
                  className="p-1 hover:bg-gray-100 rounded transition"
                >
                  <ChevronRight size={20} className="text-gray-600" />
                </button>
              </div>

              {/* 부서 선택 */}
              <div className="flex items-center gap-2">
                <label className="text-sm font-medium text-gray-700">조직:</label>
                <select
                  value={selectedDepartmentId}
                  onChange={(e) => setSelectedDepartmentId(e.target.value)}
                  className="px-3 py-1.5 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                >
                  <option value="all">전체</option>
                  {departments.map((dept) => (
                    <option key={dept.id} value={dept.id}>
                      {dept.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            {/* 월별 캘린더 */}
            <div className="bg-white rounded-xl shadow-sm border border-gray-100">
              <div className="p-4">
                {loading ? (
                  <div className="py-12 text-center text-gray-500">로딩 중...</div>
                ) : (
                  <>
                    {/* 캘린더 */}
                    <div className="overflow-x-auto mb-6">
                      <table className="w-full table-fixed border-collapse min-w-[700px]">
                        <thead>
                          <tr className="border-b-2 border-gray-300">
                            <th className="py-2 px-2 text-center text-sm font-bold text-red-600 bg-red-50 border border-gray-200 w-[14.28%] min-w-[100px]">일</th>
                            <th className="py-2 px-2 text-center text-sm font-bold text-gray-700 bg-gray-50 border border-gray-200 w-[14.28%] min-w-[100px]">월</th>
                            <th className="py-2 px-2 text-center text-sm font-bold text-gray-700 bg-gray-50 border border-gray-200 w-[14.28%] min-w-[100px]">화</th>
                            <th className="py-2 px-2 text-center text-sm font-bold text-gray-700 bg-gray-50 border border-gray-200 w-[14.28%] min-w-[100px]">수</th>
                            <th className="py-2 px-2 text-center text-sm font-bold text-gray-700 bg-gray-50 border border-gray-200 w-[14.28%] min-w-[100px]">목</th>
                            <th className="py-2 px-2 text-center text-sm font-bold text-gray-700 bg-gray-50 border border-gray-200 w-[14.28%] min-w-[100px]">금</th>
                            <th className="py-2 px-2 text-center text-sm font-bold text-blue-600 bg-blue-50 border border-gray-200 w-[14.28%] min-w-[100px]">토</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(() => {
                            // 현재 시간 (KST) - 유틸리티 함수 사용
                            const todayStr = getCurrentKSTDate();
                            const currentTimeStr = getCurrentKSTTime();

                            if (!overtimePeriod) {
                              return (
                                <tr>
                                  <td colSpan={7} className="py-12 text-center text-gray-500">
                                    집계 기간을 계산하는 중...
                                  </td>
                                </tr>
                              );
                            }

                            // 집계 기간의 시작일과 종료일
                            const startDate = new Date(overtimePeriod.startDate);
                            const endDate = new Date(overtimePeriod.endDate);

                            // 첫 날의 요일 (0=일요일, 6=토요일)
                            const firstDayOfWeek = startDate.getDay();

                            // 달력 렌더링
                            const rows = [];
                            let cells = [];

                            // 첫 주 앞 빈칸 추가
                            for (let i = 0; i < firstDayOfWeek; i++) {
                              cells.push(
                                <td key={`empty-start-${i}`} className="border border-gray-200 bg-gray-100 h-24 w-[14.28%] min-w-[100px]"></td>
                              );
                            }

                            // 집계 기간 내의 모든 날짜 순회
                            const currentDate = new Date(startDate);
                            let dateIndex = 0;

                            while (currentDate <= endDate) {
                              const dateStr = currentDate.toISOString().split('T')[0]; // YYYY-MM-DD
                              const dayOfWeek = currentDate.getDay();
                              const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;
                              const day = currentDate.getDate();
                              const month = currentDate.getMonth() + 1;
                              const year = currentDate.getFullYear();

                              // 공휴일 확인
                              const holidayName = holidays.get(dateStr);
                              const isHoliday = !!holidayName;

                              // 해당 날짜의 승인된 연장근로 목록 (종료 시간 경과한 것만)
                              const dayOvertimes = filterApprovedOvertimes({
                                requests: overtimeRequests, todayStr, currentTimeStr,
                                dateStr, departmentId: selectedDepartmentId, employees,
                              });

                              // 배경색 (주말과 공휴일 구분)
                              const bgColor = isWeekend || isHoliday ? "bg-blue-50" : "bg-blue-50/50";

                              // 다른 달의 날짜인지 확인 (selectedMonth와 다르면 회색 텍스트)
                              const isOtherMonth = month !== selectedMonth;

                              cells.push(
                                <td
                                  key={`${year}-${month}-${day}`}
                                  className={`border border-gray-200 p-2 align-top h-24 w-[14.28%] min-w-[100px] ${bgColor} ring-1 ring-inset ring-blue-200`}
                                >
                                  <div className="flex items-start justify-between gap-1 mb-1">
                                    <div
                                      className={`text-sm font-bold flex items-baseline gap-0.5 ${
                                        dayOfWeek === 0 || isHoliday
                                          ? "text-red-600"
                                          : dayOfWeek === 6
                                          ? "text-blue-600"
                                          : isOtherMonth
                                          ? "text-gray-400"
                                          : "text-gray-700"
                                      }`}
                                    >
                                      {isOtherMonth && <span className="text-[10px]">{month}/</span>}
                                      <span>{day}</span>
                                    </div>
                                    {isHoliday && (
                                      <div className="text-[9px] text-red-500 font-medium leading-tight">
                                        {holidayName}
                                      </div>
                                    )}
                                  </div>
                                  <div className="space-y-0.5 overflow-y-auto max-h-14">
                                    {dayOvertimes.map((req) => {
                                      const emp = employees.find((e) => e.id === req.user_id);
                                      const empName = emp?.name || "알수없음";
                                      return (
                                        <div
                                          key={req.id}
                                          className="text-xs bg-green-100 text-green-800 px-1 py-0.5 rounded flex items-center gap-1"
                                          title={`${empName}: ${req.hours}시간 (${formatTime(req.start_time)}-${formatTime(req.end_time)})`}
                                        >
                                          <span className="truncate flex-1 min-w-0">{empName}</span>
                                          <span className="flex-shrink-0 text-[10px] font-bold">{req.hours}H</span>
                                        </div>
                                      );
                                    })}
                                  </div>
                                </td>
                              );

                              // 다음 날로 이동
                              currentDate.setDate(currentDate.getDate() + 1);
                              dateIndex++;

                              // 토요일이 끝나면 새로운 행 시작
                              if (dayOfWeek === 6) {
                                rows.push(<tr key={`week-${rows.length}`}>{cells}</tr>);
                                cells = [];
                              }
                            }

                            // 마지막 주 처리 (토요일이 아닌 날로 끝나는 경우)
                            if (cells.length > 0 && cells.length < 7) {
                              // 남은 칸 채우기
                              while (cells.length < 7) {
                                cells.push(
                                  <td key={`empty-end-${cells.length}`} className="border border-gray-200 bg-gray-100 h-24 w-[14.28%] min-w-[100px]"></td>
                                );
                              }
                              rows.push(<tr key={`week-${rows.length}`}>{cells}</tr>);
                            }

                            return rows;
                          })()}
                        </tbody>
                      </table>
                    </div>

                    {/* 직원별 월 연장근로 합계 */}
                    <div className="border-t-2 border-gray-300 pt-4">
                      <h3 className="text-base font-bold text-gray-800 mb-3">직원별 월 연장근로 합계</h3>
                      <div className="overflow-x-auto">
                        <table className="w-full table-auto min-w-[600px]">
                          <thead>
                            <tr className="border-b border-gray-200 bg-gray-50">
                              <th className="py-2 px-3 text-left text-sm font-semibold text-gray-700 min-w-[80px]">직원명</th>
                              <th className="py-2 px-3 text-left text-sm font-semibold text-gray-700 min-w-[100px]">부서</th>
                              <th className="py-2 px-3 text-center text-sm font-semibold text-gray-700 min-w-[100px] whitespace-nowrap">연장근로 시간</th>
                              <th className="py-2 px-3 text-center text-sm font-semibold text-gray-700 min-w-[120px] whitespace-nowrap">통상임금(시간)</th>
                              <th className="py-2 px-3 text-right text-sm font-semibold text-gray-700 min-w-[120px] whitespace-nowrap">연장수당 (x1.5)</th>
                            </tr>
                          </thead>
                          <tbody>
                            {(() => {
                              // 현재 시간 (KST) - 유틸리티 함수 사용
                              const todayStr = getCurrentKSTDate();
                              const currentTimeStr = getCurrentKSTTime();

                              // 집계 기간 내의 승인된 연장근로 (종료 시간 경과한 것만)
                              const monthOvertimes = filterApprovedOvertimes({
                                requests: overtimeRequests, todayStr, currentTimeStr,
                                period: overtimePeriod, departmentId: selectedDepartmentId, employees,
                              });

                              // 직원별 합계 계산
                              const employeeSummary = new Map<string, { hours: number; ordinaryWage: number; deptId: string }>();

                              monthOvertimes.forEach((req) => {
                                const emp = employees.find((e) => e.id === req.user_id);
                                if (!emp) return;

                                const current = employeeSummary.get(req.user_id) || {
                                  hours: 0,
                                  ordinaryWage: emp.ordinary_wage || 0,
                                  deptId: emp.department_id,
                                };
                                current.hours += req.hours;
                                employeeSummary.set(req.user_id, current);
                              });

                              // 직원별로 정렬 (이름순)
                              const sortedEmployees = Array.from(employeeSummary.entries())
                                .map(([userId, data]) => {
                                  const emp = employees.find((e) => e.id === userId);
                                  return {
                                    userId,
                                    name: emp?.name || "알수없음",
                                    deptName: departments.find((d) => d.id === data.deptId)?.name || "-",
                                    hours: data.hours,
                                    ordinaryWage: data.ordinaryWage,
                                    overtimePay: Math.round(data.hours * data.ordinaryWage * 1.5),
                                  };
                                })
                                .sort((a, b) => a.name.localeCompare(b.name));

                              // 전체 합계
                              const totalHours = sortedEmployees.reduce((sum, emp) => sum + emp.hours, 0);
                              const totalPay = sortedEmployees.reduce((sum, emp) => sum + emp.overtimePay, 0);

                              if (sortedEmployees.length === 0) {
                                return (
                                  <tr>
                                    <td colSpan={5} className="py-8 text-center text-sm text-gray-500">
                                      해당 기간에 승인된 연장근로가 없습니다.
                                    </td>
                                  </tr>
                                );
                              }

                              return (
                                <>
                                  {sortedEmployees.map((emp) => (
                                    <tr key={emp.userId} className="border-b border-gray-100 hover:bg-gray-50">
                                      <td className="py-2 px-3 text-sm text-gray-800">{emp.name}</td>
                                      <td className="py-2 px-3 text-sm text-gray-600">{emp.deptName}</td>
                                      <td className="py-2 px-3 text-sm text-center font-medium text-blue-600">
                                        {emp.hours}시간
                                      </td>
                                      <td className="py-2 px-3 text-sm text-center text-gray-600">
                                        {emp.ordinaryWage > 0 ? `${emp.ordinaryWage.toLocaleString()}원` : "-"}
                                      </td>
                                      <td className="py-2 px-3 text-sm text-right font-medium text-green-600">
                                        {emp.ordinaryWage > 0 ? `${emp.overtimePay.toLocaleString()}원` : "-"}
                                      </td>
                                    </tr>
                                  ))}
                                  {/* 합계 행 */}
                                  <tr className="border-t-2 border-gray-300 bg-blue-50 font-bold">
                                    <td className="py-2 px-3 text-sm text-gray-800">합계</td>
                                    <td className="py-2 px-3 text-sm text-gray-600">-</td>
                                    <td className="py-2 px-3 text-sm text-center text-blue-600">
                                      {totalHours}시간
                                    </td>
                                    <td className="py-2 px-3 text-sm text-center text-gray-600">-</td>
                                    <td className="py-2 px-3 text-sm text-right text-green-600">
                                      {totalPay.toLocaleString()}원
                                    </td>
                                  </tr>
                                </>
                              );
                            })()}
                          </tbody>
                        </table>
                      </div>
                      <p className="text-xs text-gray-500 mt-3">
                        * 연장수당 = 연장시간 × 통상임금 × 1.5 (집계 기간 내 승인되고 종료 시간이 경과한 연장근로만 계산)
                      </p>
                    </div>
                  </>
                )}
              </div>
            </div>
          </div>
        )}

        {/* 연장근로 현황 탭 */}
        {activeTab === "overtimeStatus" && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            {/* 월 필터 */}
            <div className="p-3 border-b border-gray-100 flex justify-end">
              <div className="flex items-center gap-2">
                <button
                  onClick={handlePrevMonth}
                  className="p-1 hover:bg-gray-100 rounded transition"
                >
                  <ChevronLeft size={20} className="text-gray-600" />
                </button>
                <span className="text-sm font-medium text-gray-700 min-w-[100px] text-center">
                  {selectedYear}년 {selectedMonth}월
                </span>
                <button
                  onClick={handleNextMonth}
                  className="p-1 hover:bg-gray-100 rounded transition"
                >
                  <ChevronRight size={20} className="text-gray-600" />
                </button>
              </div>
            </div>

            <div className="p-4">
              {loading ? (
                <div className="py-12 text-center text-gray-500">로딩 중...</div>
              ) : !currentUserEmployee ? (
                <div className="py-12 text-center text-gray-500">
                  사용자 정보를 불러올 수 없습니다.
                </div>
              ) : (
                <>
                  {/* 집계 기간 안내 */}
                  {myOvertimePeriod && (
                    <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                      <div className="text-sm font-medium text-blue-800">
                        📅 {selectedYear}년 {selectedMonth}월 급여 집계 기간
                      </div>
                      <div className="text-xs text-blue-600 mt-1">
                        {myOvertimePeriod.startDate} ~ {myOvertimePeriod.endDate} (월급일: {myOvertimePeriod.payday})
                      </div>
                    </div>
                  )}

                  {/* 이번달 연장수당 카드 */}
                  {(() => {
                    // 현재 시간 (KST) - 유틸리티 함수 사용
                    const todayStr = getCurrentKSTDate();
                    const currentTimeStr = getCurrentKSTTime();

                    // 집계 기간 내 승인된 연장근로 시간 합계 (종료 시간 경과한 것만)
                    const monthlyApprovedHours = filterApprovedOvertimes({
                      requests: overtimeRequests, todayStr, currentTimeStr,
                      period: myOvertimePeriod, userId: currentUserId,
                    }).reduce((sum, req) => sum + req.hours, 0);

                    // 통상임금 (직원 테이블에서)
                    const ordinaryWage = currentUserEmployee?.ordinary_wage || 0;

                    // 연장수당 계산 (연장근로는 통상임금의 1.5배)
                    const overtimePay = Math.round(monthlyApprovedHours * ordinaryWage * 1.5);

                    return (
                      <div className="bg-blue-50 border border-blue-200 rounded-lg p-3 mb-4">
                        <div className="flex items-center justify-between">
                          <span className="text-xs text-blue-700 font-medium">이번달 연장수당</span>
                          <div className="flex items-center gap-1 text-xs">
                            <span className="font-bold text-blue-600">{monthlyApprovedHours}H</span>
                            <span className="text-gray-500">×</span>
                            <span className="text-gray-600">{ordinaryWage.toLocaleString()}원</span>
                            <span className="text-gray-500">× 1.5 =</span>
                            <span className="font-bold text-blue-600">{overtimePay.toLocaleString()}원</span>
                          </div>
                        </div>
                        {!currentUserEmployee?.ordinary_wage && (
                          <p className="text-xs text-orange-500 mt-1">
                            * 통상임금이 설정되지 않았습니다.
                          </p>
                        )}
                      </div>
                    );
                  })()}

                  {/* 월별 연장근로 현황 테이블 */}
                  <div className="overflow-x-auto">
                    <table className="w-full table-auto">
                      <thead>
                        <tr className="border-b border-gray-200 bg-gray-50">
                          <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                            날짜
                          </th>
                          <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                            연장근로 시간
                          </th>
                          <th className="py-1 md:py-1.5 px-2 md:px-3 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                            상태
                          </th>
                        </tr>
                      </thead>
                      <tbody>
                        {(() => {
                          // 현재 시간 (KST) - 유틸리티 함수 사용
                          const todayStr = getCurrentKSTDate();
                          const currentTimeStr = getCurrentKSTTime();

                          // 집계 기간 내 본인의 승인된 연장근로 (종료 시간 경과한 것만)
                          const myOvertimes = filterApprovedOvertimes({
                            requests: overtimeRequests, todayStr, currentTimeStr,
                            period: myOvertimePeriod, userId: currentUserId,
                          }).sort((a, b) => a.date.localeCompare(b.date));

                          if (myOvertimes.length === 0) {
                            return (
                              <tr>
                                <td colSpan={3} className="py-8 text-center text-sm text-gray-500">
                                  해당 기간에 승인된 연장근로가 없습니다.
                                </td>
                              </tr>
                            );
                          }

                          const dayNames = ["일", "월", "화", "수", "목", "금", "토"];

                          return myOvertimes.map((req) => {
                            const date = new Date(req.date);
                            const dayOfWeek = date.getDay();
                            const isWeekend = dayOfWeek === 0 || dayOfWeek === 6;

                            return (
                              <tr
                                key={req.id}
                                className={`border-b border-gray-100 ${
                                  isWeekend ? "bg-gray-50" : "hover:bg-gray-50"
                                } transition`}
                              >
                                <td
                                  className={`py-1 md:py-1.5 px-2 md:px-3 text-sm text-center whitespace-nowrap ${
                                    dayOfWeek === 0
                                      ? "text-red-500"
                                      : dayOfWeek === 6
                                      ? "text-blue-500"
                                      : "text-gray-700"
                                  }`}
                                >
                                  {req.date} ({dayNames[dayOfWeek]})
                                </td>
                                <td className="py-1 md:py-1.5 px-2 md:px-3 text-sm text-center">
                                  <span className="font-medium text-blue-600">
                                    {req.hours}시간
                                  </span>
                                </td>
                                <td className="py-1 md:py-1.5 px-2 md:px-3 text-center">
                                  <span
                                    className={`inline-block px-2 py-0.5 text-xs font-medium rounded ${getStatusBadgeClass(
                                      req.status
                                    )}`}
                                  >
                                    {req.status}
                                  </span>
                                </td>
                              </tr>
                            );
                          });
                        })()}
                      </tbody>
                    </table>
                  </div>

                  {/* 하단 안내 */}
                  <p className="text-xs text-gray-500 mt-3">
                    * 연장수당은 집계 기간 내 승인되고 종료 시간이 경과한 연장근로만 계산됩니다. (연장시간 × 통상임금 × 1.5)
                  </p>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <AttendanceLogModal
          log={selectedLog}
          employees={employees}
          workplaces={workplaces}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedLog(null);
          }}
          onSave={handleSave}
        />
      )}

      {isOvertimeModalOpen && currentUserId && (
        <OvertimeRequestModal
          request={selectedOvertimeRequest}
          employees={employees}
          currentUserId={currentUserId}
          currentUserRole={userRole as "user" | "manager" | "super_admin"}
          onClose={() => {
            setIsOvertimeModalOpen(false);
            setSelectedOvertimeRequest(null);
          }}
          onSave={handleOvertimeSave}
        />
      )}

      {isOvertimeApprovalModalOpen && selectedApprovalRequest && (
        <OvertimeApprovalModal
          request={selectedApprovalRequest}
          employeeName={getEmployeeName(selectedApprovalRequest.user_id)}
          onClose={() => {
            setIsOvertimeApprovalModalOpen(false);
            setSelectedApprovalRequest(null);
          }}
          onApprove={handleOvertimeApprove}
          onReject={handleOvertimeReject}
        />
      )}
    </div>
  );
}
