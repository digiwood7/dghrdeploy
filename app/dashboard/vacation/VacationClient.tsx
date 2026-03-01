"use client";

import { useState, useEffect } from "react";
import { Trash2, Plus, ChevronLeft, ChevronRight, ClipboardCheck } from "lucide-react";
import LeaveRequestModal from "@/components/LeaveRequestModal";
import LeaveApprovalModal from "@/components/LeaveApprovalModal";
import type { LeaveRequest, LeaveBalance } from "@/types/leave";
import type { Employee } from "@/types/employee";
import type { Department } from "@/types/department";
import {
  getLeaveRequests,
  createLeaveRequest,
  updateLeaveRequest,
  deleteLeaveRequest,
  deleteLeaveRequests,
  getEmployees,
  getDepartments,
  getLeaveBalances,
} from "@/lib/api/client";
import { getLeaveCycleYear, getLeaveCyclePeriod } from "@/lib/leave/utils";

interface VacationClientProps {
  currentUser: {
    id: string;
    email: string;
    role: "user" | "manager" | "super_admin";
  };
}

export default function VacationClient({ currentUser }: VacationClientProps) {
  const [activeTab, setActiveTab] = useState<"usage" | "detail">("usage");
  const [leaveRequests, setLeaveRequests] = useState<LeaveRequest[]>([]);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDepartmentId, setSelectedDepartmentId] = useState<string>("all");
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedRequest, setSelectedRequest] = useState<LeaveRequest | null>(null);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);

  // 연차 상세 현황 탭 관련 state
  const [leaveBalances, setLeaveBalances] = useState<LeaveBalance[]>([]);
  const [selectedYear, setSelectedYear] = useState<number>(new Date().getFullYear());
  const [detailLoading, setDetailLoading] = useState(false);

  // 승인/반려 모달 관련 state
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [selectedApprovalRequest, setSelectedApprovalRequest] = useState<LeaveRequest | null>(null);

  // 현재 사용자의 부서 정보
  const currentUserEmployee = employees.find((emp) => emp.id === currentUser.id);
  const currentUserDepartmentId = currentUserEmployee?.department_id || "";

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    try {
      setLoading(true);
      const [requests, emps, depts] = await Promise.all([
        getLeaveRequests(),
        getEmployees(),
        getDepartments(),
      ]);
      setLeaveRequests(requests);
      setEmployees(emps);
      setDepartments(depts);
    } catch (error) {
      console.error("데이터를 불러오는데 실패했습니다:", error);
      alert("데이터를 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  // 권한에 따른 초기 부서 필터 설정
  useEffect(() => {
    if (employees.length > 0 && currentUser) {
      if (currentUser.role === "super_admin") {
        setSelectedDepartmentId("all");
      } else {
        setSelectedDepartmentId(currentUserDepartmentId);
      }
    }
  }, [employees, currentUser, currentUserDepartmentId]);

  // 연차 상세 현황 탭 활성화 시 데이터 로드
  useEffect(() => {
    if (activeTab === "detail") {
      loadLeaveBalances();
    }
  }, [activeTab, currentUser.id]);

  const loadLeaveBalances = async () => {
    try {
      setDetailLoading(true);
      const balances = await getLeaveBalances(currentUser.id);
      setLeaveBalances(balances);
    } catch (error) {
      console.error("연차 잔액 조회 실패:", error);
      alert("연차 잔액을 불러오는데 실패했습니다.");
    } finally {
      setDetailLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("정말 삭제하시겠습니까?")) {
      try {
        await deleteLeaveRequest(id);
        setLeaveRequests(leaveRequests.filter((r) => r.id !== id));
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
        await deleteLeaveRequests(selectedIds);
        setLeaveRequests(leaveRequests.filter((r) => !selectedIds.includes(r.id)));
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
    if (selectedIds.length === filteredLeaveRequests.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(filteredLeaveRequests.map((r) => r.id));
    }
  };

  const handleSave = async (request: Omit<LeaveRequest, "id">) => {
    try {
      if (selectedRequest) {
        const updated = await updateLeaveRequest(selectedRequest.id, request);
        setLeaveRequests(
          leaveRequests.map((r) => (r.id === selectedRequest.id ? updated : r))
        );
      } else {
        const created = await createLeaveRequest(request);
        setLeaveRequests([created, ...leaveRequests]);
      }
      setIsModalOpen(false);
      setSelectedRequest(null);
    } catch (error) {
      console.error("저장 실패:", error);
      alert("저장에 실패했습니다.");
    }
  };

  // 승인 권한 확인 함수
  const canApprove = (request: LeaveRequest) => {
    const requester = employees.find((e) => e.id === request.user_id);
    if (!requester) return false;

    // 총괄책임자는 모든 승인요청 상태 처리 가능
    if (currentUser.role === "super_admin") {
      return request.status === "승인요청";
    }

    // 관리자는 같은 부서의 user 신청만 처리 가능
    if (currentUser.role === "manager") {
      return (
        request.status === "승인요청" &&
        requester.role === "user" &&
        requester.department_id === currentUserDepartmentId
      );
    }

    return false;
  };

  // 승인 처리
  const handleApprove = async (requestId: string) => {
    const response = await fetch("/api/leave/approve", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leaveRequestId: requestId, action: "승인" }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "승인 실패");
    }

    // 상태 업데이트
    setLeaveRequests(
      leaveRequests.map((r) =>
        r.id === requestId ? { ...r, status: "승인" as const, rejection_reason: null } : r
      )
    );
  };

  // 반려 처리
  const handleReject = async (requestId: string, reason: string) => {
    const response = await fetch("/api/leave/approve", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        leaveRequestId: requestId,
        action: "반려",
        rejectionReason: reason,
      }),
    });

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.error || "반려 실패");
    }

    // 상태 업데이트
    setLeaveRequests(
      leaveRequests.map((r) =>
        r.id === requestId ? { ...r, status: "반려" as const, rejection_reason: reason } : r
      )
    );
  };

  const getEmployeeName = (userId: string) => {
    const emp = employees.find((e) => e.id === userId);
    return emp ? emp.name : "-";
  };

  const getStatusBadgeClass = (status: string) => {
    switch (status) {
      case "승인":
        return "bg-green-100 text-green-800";
      case "반려":
        return "bg-red-100 text-red-800";
      default:
        return "bg-yellow-100 text-yellow-800";
    }
  };

  // 부서별, 연도별 필터링된 휴가 신청 목록 (최신 날짜가 상단)
  const filteredLeaveRequests = leaveRequests
    .filter((request) => {
      // 연도 필터
      const requestYear = new Date(request.start_date).getFullYear();
      if (requestYear !== selectedYear) return false;

      // 부서 필터
      if (selectedDepartmentId === "all") return true;
      const employee = employees.find((emp) => emp.id === request.user_id);
      return employee?.department_id === selectedDepartmentId;
    })
    .sort((a, b) => {
      // start_date 기준 내림차순 정렬 (최신 날짜가 위로)
      return new Date(b.start_date).getTime() - new Date(a.start_date).getTime();
    });

  // 선택 가능한 부서 목록 (권한에 따라)
  const availableDepartments = currentUser.role === "super_admin"
    ? departments
    : departments.filter((dept) => dept.id === currentUserDepartmentId);

  // 삭제 가능 여부 확인 함수 - 총괄책임자 또는 본인만 가능
  const canDelete = (request: LeaveRequest) => {
    if (currentUser.role === "super_admin") return true;
    return request.user_id === currentUser.id;
  };

  // 수정 가능 여부 확인 함수 - 총괄책임자 또는 본인만 가능
  const canEdit = (request: LeaveRequest) => {
    if (currentUser.role === "super_admin") return true;
    return request.user_id === currentUser.id;
  };

  // 현재 주기의 총 연차 정보 계산 (Step 2 - 상단 카드용)
  const getCurrentCycleSummary = () => {
    const currentEmp = employees.find((emp) => emp.id === currentUser.id);
    if (!currentEmp || !currentEmp.leave_start_date) {
      return { totalDays: 0, usedDays: 0, remainingDays: 0 };
    }

    // 선택된 연도의 1월 1일 기준으로 해당 연도가 속한 연차 주기를 찾음
    const targetDate = new Date(selectedYear, 0, 1);
    let cycleYear = getLeaveCycleYear(currentEmp.leave_start_date, targetDate);

    // 연차 기준일이 선택 연도보다 이후인 경우, 해당 연도 기준일로 다시 계산
    if (cycleYear === 0) {
      const leaveStart = new Date(currentEmp.leave_start_date);
      if (leaveStart.getFullYear() === selectedYear) {
        cycleYear = 1;
      } else {
        return { totalDays: 0, usedDays: 0, remainingDays: 0 };
      }
    }

    // 해당 cycle_year의 balance를 먼저 찾고, 없으면 가장 최근 balance 사용
    let balance = leaveBalances.find((b) => b.cycle_year === cycleYear);
    if (!balance && leaveBalances.length > 0) {
      // 가장 최근(높은) cycle_year의 balance 사용
      balance = leaveBalances.reduce((prev, curr) =>
        curr.cycle_year > prev.cycle_year ? curr : prev
      );
      cycleYear = balance.cycle_year;
    }
    if (!balance) {
      return { totalDays: 0, usedDays: 0, remainingDays: 0 };
    }

    // 연차 주기 범위를 가져옴
    const { startDate: cycleStartDate, endDate: cycleEndDate } = getLeaveCyclePeriod(
      currentEmp.leave_start_date,
      cycleYear
    );

    // 해당 연차 주기 범위 내의 모든 승인된 휴가 사용량 계산
    const usedDays = leaveRequests
      .filter(req => {
        if (req.user_id !== currentUser.id || req.status !== '승인') {
          return false;
        }
        const reqDate = new Date(req.start_date);
        return reqDate >= cycleStartDate && reqDate <= cycleEndDate;
      })
      .reduce((sum, req) => sum + req.days_count, 0);

    // 1차년도인 경우 현재까지 발생한 연차로 계산
    let totalDays = balance.total_days;
    if (cycleYear === 1) {
      const today = new Date();
      const leaveStartDate = new Date(currentEmp.leave_start_date);
      const calcDate = cycleEndDate < today ? cycleEndDate : today;
      const monthsWorked = (calcDate.getFullYear() - leaveStartDate.getFullYear()) * 12
                          + (calcDate.getMonth() - leaveStartDate.getMonth());
      totalDays = Math.max(0, Math.min(monthsWorked, 11));
    }

    return {
      totalDays: totalDays,
      usedDays: usedDays,
      remainingDays: totalDays - usedDays
    };
  };

  // 연차 상세 현황 데이터 계산 (Step 1) - DB의 월별 발생 이력 사용
  const getMonthlyLeaveData = (month: number) => {
    const currentEmp = employees.find((emp) => emp.id === currentUser.id);
    if (!currentEmp || !currentEmp.leave_start_date) {
      return {
        totalDaysGenerated: null, // 해당 월에 발생한 연차
        monthlyUsed: null,        // 해당 월 사용 연차
        cumulativeUsed: null,     // 누적 사용 연차
        remaining: null           // 잔여 연차
      };
    }

    const leaveStartDate = new Date(currentEmp.leave_start_date);
    const leaveStartMonth = leaveStartDate.getMonth() + 1; // 1-12
    const targetDate = new Date(selectedYear, month - 1, 1);

    // 연차 기준일이 아직 도래하지 않은 경우
    if (targetDate < leaveStartDate) {
      return {
        totalDaysGenerated: null,
        monthlyUsed: null,
        cumulativeUsed: null,
        remaining: null
      };
    }

    // 현재 주기 연도 계산
    const cycleYear = getLeaveCycleYear(currentEmp.leave_start_date, targetDate);
    if (cycleYear === 0) {
      return {
        totalDaysGenerated: null,
        monthlyUsed: null,
        cumulativeUsed: null,
        remaining: null
      };
    }

    // 해당 주기의 연차 잔액 찾기
    const balance = leaveBalances.find((b) => b.cycle_year === cycleYear);
    if (!balance) {
      return {
        totalDaysGenerated: null,
        monthlyUsed: null,
        cumulativeUsed: null,
        remaining: null
      };
    }

    // 1. 총 발생 연차 계산 (1년 미만 vs 1년 이상 분기)
    let totalDaysGenerated = null;

    if (cycleYear === 1) {
      // 1년 미만: 연차 발생월부터 매월 1일씩 발생
      // 입사일 기준 1개월 경과부터 발생 시작
      const currentMonthDate = new Date(selectedYear, month - 1, 1);
      const monthsSinceStart = (currentMonthDate.getFullYear() - leaveStartDate.getFullYear()) * 12
                             + (currentMonthDate.getMonth() - leaveStartDate.getMonth());

      // 현재 날짜와 비교: 미래 월은 표시하지 않음
      const today = new Date();
      const isFutureMonth = currentMonthDate > today;

      // 1개월 경과 && 11개월 이하 && 미래가 아닌 경우만 발생
      if (monthsSinceStart >= 1 && monthsSinceStart <= 11 && !isFutureMonth) {
        totalDaysGenerated = 1.0; // 매월 1일
      }
    } else {
      // 1년 이상: 연차 발생월에만 전체 연차 한번에 표시
      if (month === leaveStartMonth) {
        // 미래 연도는 표시하지 않음
        const currentYear = new Date().getFullYear();
        if (selectedYear <= currentYear) {
          totalDaysGenerated = balance.total_days;
        }
      }
    }

    // 2. 해당 월 사용 연차 계산 (승인된 휴가만)
    const monthlyUsed = leaveRequests
      .filter(req =>
        req.user_id === currentUser.id &&
        req.status === '승인' &&
        req.start_date.startsWith(`${selectedYear}-${month.toString().padStart(2, '0')}`)
      )
      .reduce((sum, req) => sum + req.days_count, 0);

    // 미래 월인지 확인
    const today = new Date();
    const currentMonthDate = new Date(selectedYear, month - 1, 1);
    const isFutureMonth = currentMonthDate > today;

    // 미래 월이고 해당 월에 휴가 신청이 없으면 모든 값을 null로 반환
    if (isFutureMonth && monthlyUsed === 0) {
      return {
        totalDaysGenerated,
        monthlyUsed: null,
        cumulativeUsed: null,
        remaining: null
      };
    }

    // 3. 누적 사용 연차 계산 (연차 주기 시작일부터 현재 월까지)
    // 연차 주기 범위를 가져옴 (연도를 넘어가는 경우도 처리)
    const { startDate: cycleStartDate, endDate: cycleEndDate } = getLeaveCyclePeriod(
      currentEmp.leave_start_date,
      cycleYear
    );

    // 현재 조회 월의 마지막 날
    const currentMonthEnd = new Date(selectedYear, month, 0); // 해당 월의 마지막 날

    // 누적 사용량 계산: 주기 시작일 ~ 현재 조회 월 말일 범위 내의 모든 승인된 휴가
    const cumulativeUsed = leaveRequests
      .filter(req => {
        if (req.user_id !== currentUser.id || req.status !== '승인') {
          return false;
        }
        const reqDate = new Date(req.start_date);
        // 주기 시작일 이후 && 현재 조회 월 이하
        return reqDate >= cycleStartDate && reqDate <= currentMonthEnd && reqDate <= cycleEndDate;
      })
      .reduce((sum, req) => sum + req.days_count, 0);

    // 4. 잔여 연차 계산
    // 해당 월까지 실제 발생한 연차 - 누적 사용
    let remaining: number;

    if (cycleYear === 1) {
      // 1년 미만: 현재 조회 월까지 발생한 연차만 계산
      // 조회 월과 오늘 중 더 이른 날짜 기준
      const calcDate = currentMonthEnd < today ? currentMonthEnd : today;
      const monthsWorked = (calcDate.getFullYear() - leaveStartDate.getFullYear()) * 12
                          + (calcDate.getMonth() - leaveStartDate.getMonth());
      const actualDaysAccrued = Math.max(0, Math.min(monthsWorked, 11)); // 0~11일
      remaining = actualDaysAccrued - cumulativeUsed;
    } else {
      // 1년 이상: balance.total_days 사용
      remaining = balance.total_days - cumulativeUsed;
    }

    return {
      totalDaysGenerated,
      monthlyUsed,
      cumulativeUsed,
      remaining
    };
  };

  return (
    <div className="w-full h-full p-4 md:p-8 pt-16 md:pt-8">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-8">
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex-1">
            <h1 className="text-lg md:text-2xl font-bold text-gray-800">휴가 관리</h1>
            <p className="text-sm md:text-base text-gray-600 mt-1">
              휴가 신청 내역을 관리합니다.
            </p>
          </div>
          {activeTab === "usage" && (
            <button
              onClick={() => {
                setSelectedRequest(null);
                setIsModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-3 md:px-4 py-2 text-white rounded-lg hover:opacity-90 transition text-sm md:text-base flex-shrink-0"
              style={{ backgroundColor: "var(--color-digiwood-green)" }}
            >
              <Plus size={18} />
              <span className="font-medium">휴가 신청하기</span>
            </button>
          )}
        </div>

        {/* 탭 메뉴 */}
        <div className="border-b border-gray-200">
          <div className="flex gap-8">
            <button
              onClick={() => setActiveTab("usage")}
              className={`pb-4 px-1 font-medium transition-colors relative ${
                activeTab === "usage"
                  ? "text-gray-900"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              휴가 사용 내역
              {activeTab === "usage" && (
                <div
                  className="absolute bottom-0 left-0 right-0 h-0.5"
                  style={{ backgroundColor: "var(--color-digiwood-green)" }}
                />
              )}
            </button>
            <button
              onClick={() => setActiveTab("detail")}
              className={`pb-4 px-1 font-medium transition-colors relative ${
                activeTab === "detail"
                  ? "text-gray-900"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              연차 상세 현황
              {activeTab === "detail" && (
                <div
                  className="absolute bottom-0 left-0 right-0 h-0.5"
                  style={{ backgroundColor: "var(--color-digiwood-green)" }}
                />
              )}
            </button>
          </div>
        </div>

        {/* 탭 컨텐츠 */}
        {activeTab === "usage" && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            {/* 연도/조직 필터 */}
            <div className="p-4 border-b border-gray-100 flex justify-end">
              <div className="flex items-center gap-4">
                {/* 연도 필터 */}
                <div className="flex items-center gap-2">
                  <label className="text-sm font-medium text-gray-700">연도:</label>
                  <div className="flex items-center gap-1">
                    <button
                      onClick={() => setSelectedYear(selectedYear - 1)}
                      className="p-1 hover:bg-gray-100 rounded transition"
                    >
                      <ChevronLeft size={18} className="text-gray-600" />
                    </button>
                    <span className="text-sm font-medium text-gray-700 min-w-[60px] text-center">
                      {selectedYear}년
                    </span>
                    <button
                      onClick={() => setSelectedYear(selectedYear + 1)}
                      className="p-1 hover:bg-gray-100 rounded transition"
                    >
                      <ChevronRight size={18} className="text-gray-600" />
                    </button>
                  </div>
                </div>

                {/* 조직 필터 */}
                <div className="flex items-center gap-2">
                  <label className={`text-sm font-medium ${currentUser.role === "super_admin" ? "text-gray-700" : "text-gray-400"}`}>조직:</label>
                  <select
                    value={selectedDepartmentId}
                    onChange={(e) => setSelectedDepartmentId(e.target.value)}
                    className={`px-3 py-2 border rounded-lg text-sm ${
                      currentUser.role === "super_admin"
                        ? "border-gray-300 bg-white text-gray-700 focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                        : "border-gray-200 bg-gray-100 text-gray-400 cursor-not-allowed"
                    }`}
                    disabled={currentUser.role !== "super_admin"}
                  >
                    {currentUser.role === "super_admin" && (
                      <option value="all">전체</option>
                    )}
                    {availableDepartments.map((dept) => (
                      <option key={dept.id} value={dept.id}>
                        {dept.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  {currentUser.role === "super_admin" && (
                    <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center">
                      <input
                        type="checkbox"
                        checked={
                          selectedIds.length === filteredLeaveRequests.length &&
                          filteredLeaveRequests.length > 0
                        }
                        onChange={handleSelectAll}
                        className="w-4 h-4 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 whitespace-nowrap w-[80px]">
                    상태
                  </th>
                  <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                    신청자
                  </th>
                  <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                    휴가 유형
                  </th>
                  <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 whitespace-nowrap w-[100px]">
                    시작일
                  </th>
                  <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 whitespace-nowrap w-[100px]">
                    종료일
                  </th>
                  <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 whitespace-nowrap w-[120px]">
                    사유
                  </th>
                  <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                    작업
                  </th>
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={currentUser.role === "super_admin" ? 8 : 7} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                      로딩 중...
                    </td>
                  </tr>
                ) : filteredLeaveRequests.length === 0 ? (
                  <tr>
                    <td colSpan={currentUser.role === "super_admin" ? 8 : 7} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                      등록된 휴가 신청이 없습니다.
                    </td>
                  </tr>
                ) : (
                  filteredLeaveRequests.map((request) => (
                    <tr
                      key={request.id}
                      className="border-b border-gray-100 hover:bg-gray-50 transition"
                    >
                      {currentUser.role === "super_admin" && (
                        <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-center">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(request.id)}
                            onChange={() => handleCheckboxChange(request.id)}
                            className="w-4 h-4 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          <span
                            className={`inline-block px-1.5 py-0.5 text-xs font-medium rounded text-center whitespace-nowrap ${getStatusBadgeClass(
                              request.status
                            )}`}
                          >
                            {request.status}
                          </span>
                          {canApprove(request) && (
                            <button
                              onClick={() => {
                                setSelectedApprovalRequest(request);
                                setIsApprovalModalOpen(true);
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
                      <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-center">
                        {canEdit(request) ? (
                          <button
                            onClick={() => {
                              setSelectedRequest(request);
                              setIsModalOpen(true);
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
                      <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-sm text-gray-700 text-center">
                        {request.type}
                      </td>
                      <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-sm text-gray-700 whitespace-nowrap text-center">
                        {request.start_date}
                      </td>
                      <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-sm text-gray-700 whitespace-nowrap text-center">
                        {request.end_date}
                      </td>
                      <td className="py-1 md:py-1.5 px-1.5 md:px-2 max-w-[120px] text-center">
                        <span
                          className="text-sm text-gray-700 truncate block"
                          title={request.reason}
                        >
                          {request.reason}
                        </span>
                      </td>
                      <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-center">
                        <div className="flex items-center justify-center gap-1">
                          {canDelete(request) ? (
                            <button
                              onClick={() => handleDelete(request.id)}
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

          {selectedIds.length > 0 && (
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
        )}

        {/* 연차 상세 현황 탭 */}
        {activeTab === "detail" && (
          <div className="bg-white rounded-xl shadow-sm border border-gray-100">
            {/* 연도 필터 */}
            <div className="p-4 border-b border-gray-100 flex justify-end">
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSelectedYear(selectedYear - 1)}
                  className="p-1 hover:bg-gray-100 rounded transition"
                >
                  <ChevronLeft size={20} className="text-gray-600" />
                </button>
                <span className="text-sm font-medium text-gray-700 min-w-[80px] text-center">
                  {selectedYear}년
                </span>
                <button
                  onClick={() => setSelectedYear(selectedYear + 1)}
                  className="p-1 hover:bg-gray-100 rounded transition"
                >
                  <ChevronRight size={20} className="text-gray-600" />
                </button>
              </div>
            </div>

            {/* 연차 상세 테이블 */}
            <div className="p-6">
              {detailLoading ? (
                <div className="py-12 text-center text-gray-500">로딩 중...</div>
              ) : !currentUserEmployee?.leave_start_date ? (
                <div className="py-12 text-center">
                  <p className="text-gray-500 mb-2">연차 계산 기준일이 설정되지 않았습니다.</p>
                  <p className="text-sm text-gray-400">직원 정보에서 연차 계산 기준일을 설정해주세요.</p>
                </div>
              ) : leaveBalances.length === 0 ? (
                <div className="py-12 text-center">
                  <p className="text-gray-500 mb-2">아직 연차 잔액 데이터가 생성되지 않았습니다.</p>
                  <p className="text-sm text-gray-400">
                    관리자에게 문의하여 연차 잔액을 생성해주세요.
                  </p>
                  <p className="text-xs text-gray-400 mt-4">
                    API 엔드포인트: POST /api/leave/balance
                  </p>
                </div>
              ) : (
                <>
                  {/* 상단 요약 카드 (Step 2) */}
                  <div className="grid grid-cols-3 gap-2 md:gap-3 mb-4 md:mb-6">
                    {(() => {
                      const summary = getCurrentCycleSummary();
                      return (
                        <>
                          {/* 총 발생 연차 카드 */}
                          <div className="bg-green-50 border border-green-200 rounded-lg p-2 md:p-3">
                            <div className="text-xs md:text-sm text-green-700 font-medium mb-0.5">
                              총 발생 연차
                            </div>
                            <div className="text-lg md:text-xl font-bold text-green-600">
                              +{summary.totalDays.toFixed(1)}일
                            </div>
                          </div>

                          {/* 사용한 연차 카드 */}
                          <div className="bg-red-50 border border-red-200 rounded-lg p-2 md:p-3">
                            <div className="text-xs md:text-sm text-red-700 font-medium mb-0.5">
                              사용한 연차
                            </div>
                            <div className="text-lg md:text-xl font-bold text-red-600">
                              -{summary.usedDays.toFixed(1)}일
                            </div>
                          </div>

                          {/* 잔여 연차 카드 */}
                          <div className="bg-blue-50 border border-blue-200 rounded-lg p-2 md:p-3">
                            <div className="text-xs md:text-sm text-blue-700 font-medium mb-0.5">
                              잔여 연차
                            </div>
                            <div className="text-lg md:text-xl font-bold text-blue-600">
                              {summary.remainingDays >= 0 ? '+' : ''}{summary.remainingDays.toFixed(1)}일
                            </div>
                          </div>
                        </>
                      );
                    })()}
                  </div>

                  {/* 연차 기준 날짜 안내 */}
                  {currentUserEmployee?.leave_start_date && (
                    <div className="mb-3 text-xs text-gray-500">
                      {currentUserEmployee.name}님 연차 기준 날짜는 {currentUserEmployee.leave_start_date} 입니다
                    </div>
                  )}

                  {/* 월별 상세 테이블 */}
                  <div className="overflow-x-auto">
                    <table className="w-full table-auto border-collapse">
                    <thead>
                      <tr className="border-b-2 border-gray-300">
                        <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-left text-sm font-semibold text-gray-700 bg-gray-50 whitespace-nowrap w-[90px]">
                          날짜
                        </th>
                        <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 bg-gray-50 whitespace-nowrap">
                          총 발생 연차
                        </th>
                        <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 bg-gray-50 whitespace-nowrap">
                          월 사용 연차
                        </th>
                        <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 bg-gray-50 whitespace-nowrap">
                          누적 사용 연차
                        </th>
                        <th className="py-1 md:py-1.5 px-1.5 md:px-2 text-center text-sm font-semibold text-gray-700 bg-gray-50 whitespace-nowrap">
                          잔여 연차
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {Array.from({ length: 12 }, (_, i) => i + 1).map((month) => {
                        const monthStr = `${selectedYear}년 ${month}월`;
                        const { totalDaysGenerated, monthlyUsed, cumulativeUsed, remaining } = getMonthlyLeaveData(month);

                        return (
                          <tr key={month} className="border-b border-gray-100 hover:bg-gray-50">
                            <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-sm text-gray-700 font-medium whitespace-nowrap">
                              {monthStr}
                            </td>
                            <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-sm text-center text-green-600">
                              {totalDaysGenerated !== null ? `+${totalDaysGenerated.toFixed(1)}일` : "-"}
                            </td>
                            <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-sm text-center text-red-600">
                              {monthlyUsed !== null ? `-${monthlyUsed.toFixed(1)}일` : "-"}
                            </td>
                            <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-sm text-center text-orange-600">
                              {cumulativeUsed !== null ? `-${cumulativeUsed.toFixed(1)}일` : "-"}
                            </td>
                            <td className="py-1 md:py-1.5 px-1.5 md:px-2 text-sm text-center font-medium text-gray-700">
                              {remaining !== null
                                ? `${remaining >= 0 ? '+' : ''}${remaining.toFixed(1)}일`
                                : "-"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                  <p className="text-xs text-gray-500 mt-4">
                    * 총 발생 연차는 +로, 사용한 연차는 -로 표시됩니다.
                  </p>
                </div>
                </>
              )}
            </div>
          </div>
        )}
      </div>

      {isModalOpen && (
        <LeaveRequestModal
          request={selectedRequest}
          employees={employees}
          currentUserId={currentUser.id}
          currentUserRole={currentUser.role}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedRequest(null);
          }}
          onSave={handleSave}
        />
      )}

      {isApprovalModalOpen && selectedApprovalRequest && (
        <LeaveApprovalModal
          request={selectedApprovalRequest}
          employeeName={getEmployeeName(selectedApprovalRequest.user_id)}
          onClose={() => {
            setIsApprovalModalOpen(false);
            setSelectedApprovalRequest(null);
          }}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}
    </div>
  );
}
