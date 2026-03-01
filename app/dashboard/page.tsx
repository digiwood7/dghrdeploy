"use client";

import { useState, useEffect } from "react";
import { useRouter } from "next/navigation";
import {
  TrendingUp,
  Users,
  Bell,
  Calendar,
  X,
  Clock,
  ClipboardCheck,
  Timer,
  BarChart3,
} from "lucide-react";
import { getKpiSettings, getKpiCompanyActuals } from "@/lib/api/client";
import type { KpiSetting, KpiCompanyActual } from "@/types/kpi";
import LeaveApprovalModal from "@/components/LeaveApprovalModal";
import OvertimeApprovalModal from "@/components/OvertimeApprovalModal";
import type { LeaveRequest } from "@/types/leave";
import type { OvertimeRequest } from "@/types/overtime";

export default function DashboardPage() {
  const router = useRouter();
  const [attendanceStats, setAttendanceStats] = useState({
    totalEmployees: 0,
    todayAttendance: {
      present: 0,
      late: 0,
      absent: 0,
      onLeave: 0,
    },
  });
  const [recentLeaveRequests, setRecentLeaveRequests] = useState<
    Array<{
      id: string;
      user_id: string;
      name: string;
      type: "연차" | "반차" | "병가";
      start_date: string;
      end_date: string;
      period: string;
      reason: string;
      status: "승인요청" | "승인" | "반려";
      rejection_reason?: string | null;
      requester_role: string;
      requester_department_id: string;
    }>
  >([]);
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    role: "user" | "manager" | "super_admin";
    department_id: string;
  } | null>(null);
  const [isApprovalModalOpen, setIsApprovalModalOpen] = useState(false);
  const [selectedLeaveRequest, setSelectedLeaveRequest] = useState<LeaveRequest | null>(null);
  const [selectedRequesterName, setSelectedRequesterName] = useState("");

  // 연장근로 신청 관련 state
  const [recentOvertimeRequests, setRecentOvertimeRequests] = useState<
    Array<{
      id: string;
      user_id: string;
      name: string;
      date: string;
      start_time: string;
      end_time: string;
      hours: number;
      reason: string;
      status: "승인요청" | "승인" | "반려";
      requester_role: string;
      requester_department_id: string;
    }>
  >([]);
  const [isLoadingOvertime, setIsLoadingOvertime] = useState(true);
  const [isOvertimeApprovalModalOpen, setIsOvertimeApprovalModalOpen] = useState(false);
  const [selectedOvertimeRequest, setSelectedOvertimeRequest] = useState<OvertimeRequest | null>(null);
  const [selectedOvertimeRequesterName, setSelectedOvertimeRequesterName] = useState("");
  const [employeeBalances, setEmployeeBalances] = useState<
    Array<{
      id: string;
      name: string;
      position: string;
      department: string;
      remainingLeave: number;
    }>
  >([]);
  const [balanceUserRole, setBalanceUserRole] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [isLoadingLeave, setIsLoadingLeave] = useState(true);
  const [isLoadingBalances, setIsLoadingBalances] = useState(true);
  const [isLoadingNotices, setIsLoadingNotices] = useState(true);
  const [notices, setNotices] = useState<
    Array<{
      id: string;
      title: string;
      date: string;
      isNew: boolean;
      isImportant: boolean;
    }>
  >([]);

  // KPI 관련 state
  const [companyKpiSettings, setCompanyKpiSettings] = useState<KpiSetting[]>([]);
  const [teamKpiSettings, setTeamKpiSettings] = useState<KpiSetting[]>([]);
  const [personalKpiSettings, setPersonalKpiSettings] = useState<KpiSetting[]>([]);
  const [kpiActuals, setKpiActuals] = useState<KpiCompanyActual[]>([]);
  const [isLoadingKpi, setIsLoadingKpi] = useState(true);

  // 근무 현황 상세 모달 관련 state
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [detailModalType, setDetailModalType] = useState<
    "present" | "late" | "absent" | "onLeave" | null
  >(null);
  const [detailEmployees, setDetailEmployees] = useState<
    Array<{
      id: string;
      name: string;
      department: string;
      position: string;
      clock_in?: string;
      clock_out?: string;
      status?: string;
    }>
  >([]);
  const [isLoadingDetail, setIsLoadingDetail] = useState(false);

  // 공지사항 상세 모달 관련 state
  const [isNoticeModalOpen, setIsNoticeModalOpen] = useState(false);
  const [selectedNotice, setSelectedNotice] = useState<{
    id: string;
    title: string;
    content: string;
    author_name: string;
    is_important: boolean;
    view_count: number;
    created_at: string;
  } | null>(null);
  const [isLoadingNotice, setIsLoadingNotice] = useState(false);

  // 근무 현황 데이터 로드
  useEffect(() => {
    const fetchAttendanceStats = async () => {
      try {
        const response = await fetch("/api/attendance/statistics");
        const data = await response.json();

        if (!data.error) {
          setAttendanceStats({
            totalEmployees: data.totalEmployees,
            todayAttendance: data.todayAttendance,
          });
        }
      } catch (error) {
        console.error("근무 현황 조회 실패:", error);
      } finally {
        setIsLoading(false);
      }
    };

    fetchAttendanceStats();
  }, []);

  // 최근 휴가 신청 데이터 로드
  useEffect(() => {
    const fetchRecentLeaveRequests = async () => {
      try {
        const response = await fetch("/api/leave/recent");
        const data = await response.json();

        if (!data.error) {
          setRecentLeaveRequests(data.recentLeaveRequests);
          setCurrentUser(data.currentUser);
        }
      } catch (error) {
        console.error("최근 휴가 신청 조회 실패:", error);
      } finally {
        setIsLoadingLeave(false);
      }
    };

    fetchRecentLeaveRequests();
  }, []);

  // 직원 연차 현황 데이터 로드
  useEffect(() => {
    const fetchEmployeeBalances = async () => {
      try {
        const response = await fetch("/api/employees/leave-balance");
        const data = await response.json();

        if (!data.error) {
          setEmployeeBalances(data.employeeBalances);
          setBalanceUserRole(data.currentUserRole);
        }
      } catch (error) {
        console.error("직원 연차 현황 조회 실패:", error);
      } finally {
        setIsLoadingBalances(false);
      }
    };

    fetchEmployeeBalances();
  }, []);

  // 공지사항 데이터 로드
  useEffect(() => {
    const fetchNotices = async () => {
      try {
        const response = await fetch("/api/notices/recent");
        const data = await response.json();

        if (!data.error) {
          setNotices(data.notices);
        }
      } catch (error) {
        console.error("공지사항 조회 실패:", error);
      } finally {
        setIsLoadingNotices(false);
      }
    };

    fetchNotices();
  }, []);

  // 연장근로 신청 데이터 로드
  useEffect(() => {
    const fetchRecentOvertimeRequests = async () => {
      try {
        const response = await fetch("/api/overtime-requests/recent");
        const data = await response.json();

        if (!data.error) {
          setRecentOvertimeRequests(data.recentOvertimeRequests);
        }
      } catch (error) {
        console.error("연장근로 신청 조회 실패:", error);
      } finally {
        setIsLoadingOvertime(false);
      }
    };

    fetchRecentOvertimeRequests();
  }, []);

  // KPI 데이터 로드 (회사 공통 + 전체 실적)
  useEffect(() => {
    const fetchKpiData = async () => {
      try {
        const currentYear = new Date().getFullYear();
        const [settings, actuals] = await Promise.all([
          getKpiSettings({ category: "company" }),
          getKpiCompanyActuals({ year: currentYear }),
        ]);
        setCompanyKpiSettings(settings);
        setKpiActuals(actuals);
      } catch (error) {
        console.error("KPI 데이터 조회 실패:", error);
      } finally {
        setIsLoadingKpi(false);
      }
    };

    fetchKpiData();
  }, []);

  // KPI 팀별/개인 데이터 로드 (currentUser 로드 후)
  useEffect(() => {
    if (!currentUser) return;
    const fetchUserKpi = async () => {
      try {
        const [teamSettings, personalSettings] = await Promise.all([
          getKpiSettings({ category: "team", department_id: currentUser.department_id }),
          getKpiSettings({ category: "personal", employee_id: currentUser.id }),
        ]);
        setTeamKpiSettings(teamSettings);
        setPersonalKpiSettings(personalSettings);
      } catch (error) {
        console.error("팀/개인 KPI 조회 실패:", error);
      }
    };

    fetchUserKpi();
  }, [currentUser]);

  // 근무 현황 상세 조회
  const handleAttendanceDetailClick = async (
    type: "present" | "late" | "absent" | "onLeave"
  ) => {
    setDetailModalType(type);
    setIsDetailModalOpen(true);
    setIsLoadingDetail(true);

    try {
      const response = await fetch(
        `/api/attendance/statistics/detail?type=${type}`
      );
      const data = await response.json();

      if (!data.error) {
        setDetailEmployees(data.employees);
      }
    } catch (error) {
      console.error("근무 현황 상세 조회 실패:", error);
    } finally {
      setIsLoadingDetail(false);
    }
  };

  const getDetailModalTitle = () => {
    switch (detailModalType) {
      case "present":
        return "출근";
      case "late":
        return "지각";
      case "absent":
        return "미출근";
      case "onLeave":
        return "휴가";
      default:
        return "";
    }
  };

  const formatTime = (timeString?: string) => {
    if (!timeString) return "-";
    return timeString.slice(0, 5); // "HH:MM" 형식
  };

  const statusBadgeClass = (status: string) =>
    status === "승인" ? "bg-green-100 text-green-700" : status === "반려" ? "bg-red-100 text-red-700" : "bg-yellow-100 text-yellow-700";

  // 공지사항 클릭 핸들러
  const handleNoticeClick = async (noticeId: string) => {
    setIsNoticeModalOpen(true);
    setIsLoadingNotice(true);

    try {
      const response = await fetch(`/api/notices/${noticeId}`);
      const data = await response.json();

      if (!data.error) {
        setSelectedNotice(data.notice);
      }
    } catch (error) {
      console.error("공지사항 상세 조회 실패:", error);
    } finally {
      setIsLoadingNotice(false);
    }
  };

  const formatNoticeDate = (dateString: string) => {
    const date = new Date(dateString);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(date.getDate()).padStart(2, "0")}`;
  };

  // 승인 권한 확인 함수 (휴가/연장근로 공용)
  const canApproveRequest = (request: { status: string; requester_role: string; requester_department_id: string }) => {
    if (!currentUser) return false;

    // 총괄책임자는 모든 승인요청 상태 처리 가능
    if (currentUser.role === "super_admin") {
      return request.status === "승인요청";
    }

    // 관리자는 같은 부서의 user 신청만 처리 가능
    if (currentUser.role === "manager") {
      return (
        request.status === "승인요청" &&
        request.requester_role === "user" &&
        request.requester_department_id === currentUser.department_id
      );
    }

    return false;
  };

  // 승인 버튼 클릭 핸들러
  const handleApprovalClick = (request: typeof recentLeaveRequests[0]) => {
    const leaveRequest: LeaveRequest = {
      id: request.id,
      user_id: request.user_id,
      type: request.type,
      start_date: request.start_date,
      end_date: request.end_date,
      days_count: request.type === "반차" ? 0.5 : 1,
      reason: request.reason,
      status: request.status,
      rejection_reason: request.rejection_reason,
    };
    setSelectedLeaveRequest(leaveRequest);
    setSelectedRequesterName(request.name);
    setIsApprovalModalOpen(true);
  };

  // 승인 처리
  const handleApprove = async (requestId: string) => {
    const response = await fetch("/api/leave/approve", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ leaveRequestId: requestId, action: "승인" }),
    });

    if (!response.ok) {
      throw new Error("승인 실패");
    }

    // 상태 업데이트
    setRecentLeaveRequests(
      recentLeaveRequests.map((r) =>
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

    if (!response.ok) {
      throw new Error("반려 실패");
    }

    // 상태 업데이트
    setRecentLeaveRequests(
      recentLeaveRequests.map((r) =>
        r.id === requestId ? { ...r, status: "반려" as const, rejection_reason: reason } : r
      )
    );
  };

  // 연장근로 승인 버튼 클릭 핸들러
  const handleOvertimeApprovalClick = (request: typeof recentOvertimeRequests[0]) => {
    const overtimeRequest: OvertimeRequest = {
      id: request.id,
      user_id: request.user_id,
      date: request.date,
      start_time: request.start_time,
      end_time: request.end_time,
      hours: request.hours,
      reason: request.reason,
      status: request.status,
    };
    setSelectedOvertimeRequest(overtimeRequest);
    setSelectedOvertimeRequesterName(request.name);
    setIsOvertimeApprovalModalOpen(true);
  };

  // 연장근로 승인 처리
  const handleOvertimeApprove = async (requestId: string) => {
    const response = await fetch(`/api/overtime-requests/${requestId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "승인" }),
    });

    if (!response.ok) {
      throw new Error("승인 실패");
    }

    // 상태 업데이트
    setRecentOvertimeRequests(
      recentOvertimeRequests.map((r) =>
        r.id === requestId ? { ...r, status: "승인" as const } : r
      )
    );
  };

  // 연장근로 반려 처리
  const handleOvertimeReject = async (requestId: string, reason: string) => {
    const response = await fetch(`/api/overtime-requests/${requestId}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status: "반려", rejection_reason: reason }),
    });

    if (!response.ok) {
      throw new Error("반려 실패");
    }

    // 상태 업데이트
    setRecentOvertimeRequests(
      recentOvertimeRequests.map((r) =>
        r.id === requestId ? { ...r, status: "반려" as const } : r
      )
    );
  };

  // 한국 시간 기준으로 날짜 표시
  const getKSTDate = () => {
    const now = new Date();
    const kstOffset = 9 * 60;
    const utcTime = now.getTime() + now.getTimezoneOffset() * 60000;
    return new Date(utcTime + kstOffset * 60000);
  };

  const today = getKSTDate();
  const dateString = `${today.getFullYear()}년 ${
    today.getMonth() + 1
  }월 ${today.getDate()}일 (${
    ["일", "월", "화", "수", "목", "금", "토"][today.getDay()]
  })`;

  // KPI 달성률 계산 헬퍼 (전월까지만 집계)
  const calcCategoryRate = (settings: KpiSetting[]): number | null => {
    if (settings.length === 0) return null;
    const currentMonth = new Date().getMonth(); // 0-based: 0=1월, 1=2월
    const maxMonth = currentMonth; // 전월까지 (2월이면 month<=1)
    const rates: number[] = [];
    for (const s of settings) {
      const sActuals = kpiActuals.filter((a) => a.setting_id === s.id && a.month <= maxMonth);
      if (sActuals.length === 0) continue;

      if (s.is_percentage || s.is_cumulative) {
        const last = [...sActuals].sort((a, b) => b.month - a.month).find((a) => a.actual_value !== 0);
        if (!last) continue;
        const target = s.monthly_targets?.[String(last.month)] ?? s.target_value ?? 0;
        if (target === 0) continue;
        rates.push(s.is_inverse ? target / last.actual_value : last.actual_value / target);
      } else if (s.monthly_targets && Object.keys(s.monthly_targets).length > 0) {
        let tSum = 0, aSum = 0;
        for (const a of sActuals) {
          tSum += s.monthly_targets[String(a.month)] ?? 0;
          aSum += a.actual_value;
        }
        if (tSum === 0) continue;
        rates.push(s.is_inverse ? tSum / aSum : aSum / tSum);
      } else if (s.target_value && s.target_value > 0) {
        const totalActual = sActuals.reduce((sum, a) => sum + a.actual_value, 0);
        rates.push(s.is_inverse ? s.target_value / totalActual : totalActual / s.target_value);
      } else if (s.max_score && s.max_score > 0) {
        const totalActual = sActuals.reduce((sum, a) => sum + a.actual_value, 0);
        rates.push(totalActual / s.max_score);
      }
    }
    if (rates.length === 0) return null;
    return (rates.reduce((a, b) => a + b, 0) / rates.length) * 100;
  };

  const companyKpiRate = calcCategoryRate(companyKpiSettings);
  const teamKpiRate = calcCategoryRate(teamKpiSettings);
  const personalKpiRate = calcCategoryRate(personalKpiSettings);

  return (
    <div className="w-full h-full p-4 md:p-8 pt-16 md:pt-8">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-8">
        {/* 헤더 */}
        <div className="flex items-start md:items-center justify-between gap-3">
          <div className="flex-1">
            <h1 className="text-lg md:text-2xl font-bold text-gray-800">{dateString}</h1>
            <p className="text-sm md:text-base text-gray-600 mt-1">오늘도 좋은 하루 되세요!</p>
          </div>
          <div className="px-2 md:px-3 py-1 md:py-1.5 bg-white rounded-lg border border-gray-200 shadow-sm flex-shrink-0">
            <span className="text-xs md:text-sm text-gray-600">총 직원수</span>
            <span className="ml-1 md:ml-2 font-bold text-sm md:text-base text-gray-800">
              {isLoading ? "-" : `${attendanceStats.totalEmployees}명`}
            </span>
          </div>
        </div>

        {/* 메인 그리드 */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
          {/* 오늘의 근무 현황 */}
          <div className="col-span-full md:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <h3 className="text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
              <TrendingUp size={16} />
              오늘의 근무 현황
            </h3>
            {isLoading ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-base text-gray-500">로딩 중...</div>
              </div>
            ) : (
              <div className="grid grid-cols-4 gap-2">
                <button
                  onClick={() => handleAttendanceDetailClick("present")}
                  className="text-center p-2 rounded-lg hover:bg-blue-50 transition cursor-pointer"
                >
                  <div className="text-xl font-bold text-blue-600 mb-0.5">
                    {attendanceStats.todayAttendance.present}
                  </div>
                  <div className="text-sm text-gray-600">출근</div>
                </button>
                <button
                  onClick={() => handleAttendanceDetailClick("late")}
                  className="text-center p-2 rounded-lg hover:bg-red-50 transition cursor-pointer"
                >
                  <div className="text-xl font-bold text-red-600 mb-0.5">
                    {attendanceStats.todayAttendance.late}
                  </div>
                  <div className="text-sm text-gray-600">지각</div>
                </button>
                <button
                  onClick={() => handleAttendanceDetailClick("absent")}
                  className="text-center p-2 rounded-lg hover:bg-orange-50 transition cursor-pointer"
                >
                  <div className="text-xl font-bold text-orange-600 mb-0.5">
                    {attendanceStats.todayAttendance.absent}
                  </div>
                  <div className="text-sm text-gray-600">미출근</div>
                </button>
                <button
                  onClick={() => handleAttendanceDetailClick("onLeave")}
                  className="text-center p-2 rounded-lg hover:bg-green-50 transition cursor-pointer"
                >
                  <div className="text-xl font-bold text-green-600 mb-0.5">
                    {attendanceStats.todayAttendance.onLeave}
                  </div>
                  <div className="text-sm text-gray-600">휴가</div>
                </button>
              </div>
            )}
          </div>

          {/* KPI 달성 현황 (회사/팀/개인 통합) */}
          <div
            onClick={() => router.push("/dashboard/kpi")}
            className="col-span-full md:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-4 cursor-pointer hover:shadow-md transition"
          >
            <h3 className="text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
              <BarChart3 size={16} />
              KPI 달성 현황 <span className="text-xs font-normal text-gray-400">(전월까지 집계)</span>
            </h3>
            {isLoadingKpi ? (
              <div className="flex items-center justify-center py-6">
                <div className="text-base text-gray-500">로딩 중...</div>
              </div>
            ) : (
              <div className="grid grid-cols-3 gap-3">
                {/* 회사 공통 */}
                <div className="text-center p-2 rounded-lg bg-blue-50/50">
                  <div className="text-xs text-gray-500 mb-1">회사 공통</div>
                  <div
                    className={`text-xl font-bold ${
                      companyKpiRate == null
                        ? "text-gray-400"
                        : companyKpiRate >= 100
                          ? "text-green-600"
                          : companyKpiRate >= 70
                            ? "text-yellow-600"
                            : "text-red-600"
                    }`}
                  >
                    {companyKpiRate != null ? `${companyKpiRate.toFixed(0)}%` : "-"}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">{companyKpiSettings.length}개 항목</div>
                </div>
                {/* 팀별 */}
                <div className="text-center p-2 rounded-lg bg-emerald-50/50">
                  <div className="text-xs text-gray-500 mb-1">팀별 KPI</div>
                  <div
                    className={`text-xl font-bold ${
                      teamKpiRate == null
                        ? "text-gray-400"
                        : teamKpiRate >= 100
                          ? "text-green-600"
                          : teamKpiRate >= 70
                            ? "text-yellow-600"
                            : "text-red-600"
                    }`}
                  >
                    {teamKpiRate != null ? `${teamKpiRate.toFixed(0)}%` : "-"}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">{teamKpiSettings.length}개 항목</div>
                </div>
                {/* 개인 평가 */}
                <div className="text-center p-2 rounded-lg bg-purple-50/50">
                  <div className="text-xs text-gray-500 mb-1">개인 평가</div>
                  <div
                    className={`text-xl font-bold ${
                      personalKpiRate == null
                        ? "text-gray-400"
                        : personalKpiRate >= 100
                          ? "text-green-600"
                          : personalKpiRate >= 70
                            ? "text-yellow-600"
                            : "text-red-600"
                    }`}
                  >
                    {personalKpiRate != null ? `${personalKpiRate.toFixed(0)}%` : "-"}
                  </div>
                  <div className="text-xs text-gray-400 mt-0.5">{personalKpiSettings.length}개 항목</div>
                </div>
              </div>
            )}
          </div>

          {/* 공지사항 */}
          <div className="col-span-full md:col-span-2 lg:col-span-1 xl:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <h3 className="text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
              <Bell size={16} />
              공지사항
            </h3>
            {isLoadingNotices ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-base text-gray-500">로딩 중...</div>
              </div>
            ) : notices.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-base text-gray-500">등록된 공지사항이 없습니다.</div>
              </div>
            ) : (
              <div className="space-y-2">
                {notices.map((notice) => (
                  <div
                    key={notice.id}
                    onClick={() => handleNoticeClick(notice.id)}
                    className="flex items-center justify-between p-2 hover:bg-gray-50 rounded-lg transition cursor-pointer"
                  >
                    <div className="flex items-center gap-1 flex-1 min-w-0">
                      {notice.isImportant && (
                        <span className="flex-shrink-0" title="중요">🔥</span>
                      )}
                      {notice.isNew && (
                        <span className="flex-shrink-0" title="새 글">🆕</span>
                      )}
                      <span className="text-sm text-gray-700 truncate">
                        {notice.title}
                      </span>
                    </div>
                    <span className="text-xs text-gray-400 flex-shrink-0 ml-2">{notice.date}</span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 연장근로 신청 */}
          <div className="col-span-full md:col-span-2 lg:col-span-1 xl:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <h3 className="text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
              <Timer size={16} />
              연장근로 신청
            </h3>
            {isLoadingOvertime ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-base text-gray-500">로딩 중...</div>
              </div>
            ) : recentOvertimeRequests.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-base text-gray-500">최근 연장근로 신청 내역이 없습니다.</div>
              </div>
            ) : (
              <div className={`space-y-1 ${recentOvertimeRequests.length > 4 ? "max-h-[140px] overflow-y-auto" : ""}`}>
                {recentOvertimeRequests.map((request) => (
                  <div
                    key={request.id}
                    className="py-1 px-2 hover:bg-gray-50 rounded-lg transition"
                  >
                    {/* 1줄: 이름 날짜 승인여부 */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-gray-800">{request.name}</span>
                        <span className="text-sm text-gray-500">{request.hours}시간</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-xs font-semibold ${statusBadgeClass(request.status)}`}
                        >
                          {request.status}
                        </span>
                        {canApproveRequest(request) && (
                          <button
                            onClick={() => handleOvertimeApprovalClick(request)}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded transition"
                            title="승인/반려"
                          >
                            <ClipboardCheck size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    {/* 2줄: 날짜 및 시간 */}
                    <div className="text-xs text-gray-500 mt-0.5">
                      {request.date} ({request.start_time.substring(0, 5)}~{request.end_time.substring(0, 5)})
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 직원 연차 현황 */}
          <div className="col-span-full lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <h3 className="text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
              <Users size={16} />
              팀원 연차 현황
            </h3>
            {isLoadingBalances ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-base text-gray-500">로딩 중...</div>
              </div>
            ) : employeeBalances.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-base text-gray-500">직원 연차 현황 데이터가 없습니다.</div>
              </div>
            ) : (
              <div
                className={`space-y-1 ${
                  balanceUserRole === "super_admin" && employeeBalances.length > 5
                    ? "max-h-[180px] overflow-y-auto"
                    : ""
                }`}
              >
                {employeeBalances.map((employee) => (
                  <div
                    key={employee.id}
                    className="flex items-center justify-between py-1 px-2 hover:bg-gray-50 rounded-lg transition"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-sm text-gray-800">{employee.name}</span>
                      <span className="text-sm text-gray-500">{employee.position}</span>
                    </div>
                    <span
                      className={`font-bold text-sm ${
                        employee.remainingLeave < 10
                          ? "text-red-600"
                          : "text-green-600"
                      }`}
                    >
                      {employee.remainingLeave}일
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* 최근 휴가 신청 */}
          <div className="col-span-full lg:col-span-2 bg-white rounded-xl shadow-sm border border-gray-100 p-4">
            <h3 className="text-base font-bold text-gray-800 mb-3 flex items-center gap-2">
              <Calendar size={16} />
              최근 휴가 신청
            </h3>
            {isLoadingLeave ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-base text-gray-500">로딩 중...</div>
              </div>
            ) : recentLeaveRequests.length === 0 ? (
              <div className="flex items-center justify-center py-8">
                <div className="text-base text-gray-500">최근 휴가 신청 내역이 없습니다.</div>
              </div>
            ) : (
              <div className="space-y-1">
                {recentLeaveRequests.map((request) => (
                  <div
                    key={request.id}
                    className="py-1 px-2 hover:bg-gray-50 rounded-lg transition"
                  >
                    {/* 1줄: 이름 유형 승인여부 */}
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2">
                        <span className="font-medium text-sm text-gray-800">{request.name}</span>
                        <span className="text-sm text-gray-500">{request.type}</span>
                      </div>
                      <div className="flex items-center gap-1">
                        <span
                          className={`px-1.5 py-0.5 rounded-full text-xs font-semibold ${statusBadgeClass(request.status)}`}
                        >
                          {request.status}
                        </span>
                        {canApproveRequest(request) && (
                          <button
                            onClick={() => handleApprovalClick(request)}
                            className="p-1 text-blue-600 hover:bg-blue-50 rounded transition"
                            title="승인/반려"
                          >
                            <ClipboardCheck size={14} />
                          </button>
                        )}
                      </div>
                    </div>
                    {/* 2줄: 기간 */}
                    <div className="text-xs text-gray-500 mt-0.5">
                      {request.period}
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* 근무 현황 상세 모달 */}
      {isDetailModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
            {/* 모달 헤더 */}
            <div className="p-4 md:p-6 border-b border-gray-200 flex items-center justify-between">
              <h2 className="text-lg md:text-xl font-bold text-gray-800 flex items-center gap-2">
                <Clock size={20} />
                오늘 {getDetailModalTitle()} 직원 ({detailEmployees.length}명)
              </h2>
              <button
                onClick={() => {
                  setIsDetailModalOpen(false);
                  setDetailEmployees([]);
                }}
                className="p-2 hover:bg-gray-100 rounded-lg transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* 모달 본문 */}
            <div className="p-4 md:p-6 flex-1 overflow-y-auto">
              {isLoadingDetail ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-base text-gray-500">로딩 중...</div>
                </div>
              ) : detailEmployees.length === 0 ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-base text-gray-500">
                    해당하는 직원이 없습니다.
                  </div>
                </div>
              ) : (
                <>
                  {/* 데스크톱 테이블 */}
                  <div className="hidden md:block overflow-x-auto">
                    <table className="w-full">
                      <thead>
                        <tr className="border-b border-gray-200">
                          <th className="text-left py-2 px-3 text-sm font-semibold text-gray-700">
                            이름
                          </th>
                          <th className="text-left py-2 px-3 text-sm font-semibold text-gray-700">
                            부서
                          </th>
                          <th className="text-left py-2 px-3 text-sm font-semibold text-gray-700">
                            직급
                          </th>
                          {(detailModalType === "present" ||
                            detailModalType === "late") && (
                            <>
                              <th className="text-center py-2 px-3 text-sm font-semibold text-gray-700">
                                출근 시간
                              </th>
                              <th className="text-center py-2 px-3 text-sm font-semibold text-gray-700">
                                퇴근 시간
                              </th>
                            </>
                          )}
                          {detailModalType === "onLeave" && (
                            <th className="text-center py-2 px-3 text-sm font-semibold text-gray-700">
                              휴가 종류
                            </th>
                          )}
                        </tr>
                      </thead>
                      <tbody>
                        {detailEmployees.map((employee) => (
                          <tr
                            key={employee.id}
                            className="border-b border-gray-100 hover:bg-gray-50 transition"
                          >
                            <td className="py-2 px-3 text-base text-gray-800 font-medium">
                              {employee.name}
                            </td>
                            <td className="py-2 px-3 text-base text-gray-600">
                              {employee.department}
                            </td>
                            <td className="py-2 px-3 text-base text-gray-600">
                              {employee.position}
                            </td>
                            {(detailModalType === "present" ||
                              detailModalType === "late") && (
                              <>
                                <td className="py-2 px-3 text-sm text-center text-gray-600">
                                  {formatTime(employee.clock_in)}
                                </td>
                                <td className="py-2 px-3 text-sm text-center text-gray-600">
                                  {formatTime(employee.clock_out)}
                                </td>
                              </>
                            )}
                            {detailModalType === "onLeave" && (
                              <td className="py-2 px-3 text-sm text-center">
                                <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-medium">
                                  {employee.status}
                                </span>
                              </td>
                            )}
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>

                  {/* 모바일 카드 */}
                  <div className="md:hidden space-y-2">
                    {detailEmployees.map((employee) => (
                      <div
                        key={employee.id}
                        className="bg-gray-50 rounded-lg p-3 border border-gray-200"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="font-bold text-base text-gray-800">
                            {employee.name}
                          </span>
                          {detailModalType === "onLeave" && (
                            <span className="px-2 py-0.5 bg-green-100 text-green-700 rounded-full text-sm font-medium">
                              {employee.status}
                            </span>
                          )}
                        </div>
                        <div className="space-y-1 text-sm text-gray-600">
                          <div className="flex gap-2">
                            <span>{employee.department}</span>
                            <span>•</span>
                            <span>{employee.position}</span>
                          </div>
                          {(detailModalType === "present" ||
                            detailModalType === "late") && (
                            <div className="flex gap-4">
                              <span>출근: {formatTime(employee.clock_in)}</span>
                              <span>퇴근: {formatTime(employee.clock_out)}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                </>
              )}
            </div>
          </div>
        </div>
      )}

      {/* 휴가 승인/반려 모달 */}
      {isApprovalModalOpen && selectedLeaveRequest && (
        <LeaveApprovalModal
          request={selectedLeaveRequest}
          employeeName={selectedRequesterName}
          onClose={() => {
            setIsApprovalModalOpen(false);
            setSelectedLeaveRequest(null);
            setSelectedRequesterName("");
          }}
          onApprove={handleApprove}
          onReject={handleReject}
        />
      )}

      {/* 연장근로 승인/반려 모달 */}
      {isOvertimeApprovalModalOpen && selectedOvertimeRequest && (
        <OvertimeApprovalModal
          request={selectedOvertimeRequest}
          employeeName={selectedOvertimeRequesterName}
          onClose={() => {
            setIsOvertimeApprovalModalOpen(false);
            setSelectedOvertimeRequest(null);
            setSelectedOvertimeRequesterName("");
          }}
          onApprove={handleOvertimeApprove}
          onReject={handleOvertimeReject}
        />
      )}

      {/* 공지사항 상세 모달 */}
      {isNoticeModalOpen && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-2xl max-h-[80vh] overflow-hidden flex flex-col">
            {/* 모달 헤더 */}
            <div className="p-4 md:p-6 border-b border-gray-200 flex items-start justify-between">
              {isLoadingNotice ? (
                <div className="text-lg font-bold text-gray-800">로딩 중...</div>
              ) : selectedNotice ? (
                <div className="flex-1 pr-4">
                  <div className="flex items-center gap-2 mb-2">
                    {selectedNotice.is_important && (
                      <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded">
                        중요
                      </span>
                    )}
                    <h2 className="text-lg md:text-xl font-bold text-gray-800">
                      {selectedNotice.title}
                    </h2>
                  </div>
                  <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
                    <span>{selectedNotice.author_name}</span>
                    <span>{formatNoticeDate(selectedNotice.created_at)}</span>
                    <span>조회 {selectedNotice.view_count}</span>
                  </div>
                </div>
              ) : (
                <div className="text-lg font-bold text-gray-800">공지사항을 찾을 수 없습니다.</div>
              )}
              <button
                onClick={() => {
                  setIsNoticeModalOpen(false);
                  setSelectedNotice(null);
                }}
                className="p-2 hover:bg-gray-100 rounded-lg transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* 모달 본문 */}
            <div className="p-4 md:p-6 flex-1 overflow-y-auto">
              {isLoadingNotice ? (
                <div className="flex items-center justify-center py-8">
                  <div className="text-base text-gray-500">로딩 중...</div>
                </div>
              ) : selectedNotice ? (
                <div className="text-sm whitespace-pre-wrap text-gray-700 leading-relaxed">
                  {selectedNotice.content}
                </div>
              ) : null}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
