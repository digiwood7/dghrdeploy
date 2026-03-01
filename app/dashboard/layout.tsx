"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useState, useEffect } from "react";
import {
  Home,
  Factory,
  Users,
  Umbrella,
  Clock,
  Network,
  LogOut,
  Menu,
  X,
  Megaphone,
  BarChart3,
  ClipboardCheck,
  ListTodo,
} from "lucide-react";
import { logout } from "@/app/login/actions";
import { calculateDistance, isMobileDevice } from "@/lib/utils/distance";
import SlimeBot from "@/components/SlimeBot";

const menuItems = [
  { name: "대시보드", href: "/dashboard", icon: Home },
  { name: "공지사항", href: "/dashboard/notices", icon: Megaphone },
  { name: "작업장 관리", href: "/dashboard/workplaces", icon: Factory },
  { name: "조직 관리", href: "/dashboard/organization", icon: Network },
  { name: "직원 관리", href: "/dashboard/employees", icon: Users },
  { name: "휴가 관리", href: "/dashboard/vacation", icon: Umbrella },
  { name: "근태 관리", href: "/dashboard/attendance", icon: Clock },
  { name: "업무관리", href: "/dashboard/task-management", icon: ListTodo },
  { name: "KPI 평가", href: "/dashboard/kpi", icon: BarChart3 },
];

// 특별 메뉴 (기간 한정)
const specialMenuItems = [
  { name: "2025년 인사평가", href: "/dashboard/evaluation", icon: ClipboardCheck },
];

export default function DashboardLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const pathname = usePathname();
  const [showLogoutModal, setShowLogoutModal] = useState(false);
  const [currentUserName, setCurrentUserName] = useState<string>("");
  const [currentUserId, setCurrentUserId] = useState<string>("");
  const [attendanceState, setAttendanceState] = useState<{
    logId: string | null;
    hasClockedIn: boolean;
    hasClockedOut: boolean;
  }>({
    logId: null,
    hasClockedIn: false,
    hasClockedOut: false,
  });
  const [isClockLoading, setIsClockLoading] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  // GPS 기반 출퇴근 검증 상태
  const [isMobile, setIsMobile] = useState<boolean | null>(null);
  const [gpsDistance, setGpsDistance] = useState<number | null>(null);
  const [workplaceInfo, setWorkplaceInfo] = useState<{
    id: string;
    name: string;
    latitude: number;
    longitude: number;
    radius_meter: number;
  } | null>(null);
  const [gpsError, setGpsError] = useState<string | null>(null);
  const [isGpsLoading, setIsGpsLoading] = useState(false);

  // 인사평가 기간 활성화 여부
  const [isEvaluationPeriod, setIsEvaluationPeriod] = useState(false);
  const [currentUserRole, setCurrentUserRole] = useState<string>("");
  const [badgeCounts, setBadgeCounts] = useState<{ leave: number; overtime: number }>({ leave: 0, overtime: 0 });

  // 현재 로그인한 사용자 정보 가져오기
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const response = await fetch("/api/current-user");
        const data = await response.json();
        if (data.name) {
          setCurrentUserName(data.name);
        }
        if (data.id) {
          setCurrentUserId(data.id);
        }
        if (data.role) {
          setCurrentUserRole(data.role);
        }
      } catch (error) {
        console.error("사용자 정보를 불러오는데 실패했습니다:", error);
      }
    };

    fetchCurrentUser();
  }, []);

  // 승인 대기 배지 카운트 (manager 이상)
  useEffect(() => {
    if (!currentUserRole || (currentUserRole !== "super_admin" && currentUserRole !== "manager")) return;
    const fetchBadgeCounts = async () => {
      try {
        const res = await fetch("/api/badge-counts");
        const data = await res.json();
        setBadgeCounts({ leave: data.leave || 0, overtime: data.overtime || 0 });
      } catch { /* ignore */ }
    };
    fetchBadgeCounts();
  }, [currentUserRole]);

  // 인사평가 기간 확인
  useEffect(() => {
    const checkEvaluationPeriod = async () => {
      try {
        const response = await fetch("/api/evaluation/periods");
        const data = await response.json();
        setIsEvaluationPeriod(!!data.period);
      } catch (error) {
        console.error("평가 기간 확인 실패:", error);
        setIsEvaluationPeriod(false);
      }
    };

    checkEvaluationPeriod();
  }, []);

  // PC/모바일 감지 및 GPS 위치 확인
  useEffect(() => {
    // 모바일인 경우 작업장 정보 및 GPS 위치 확인
    const fetchWorkplaceAndGps = async () => {
      setIsGpsLoading(true);
      setGpsError(null);

      try {
        // 1. 현재 사용자의 출퇴근 위치(작업장) 정보 조회
        const response = await fetch("/api/current-user/workplace");
        const data = await response.json();

        if (!data.workplace) {
          setGpsError("출퇴근 위치가 설정되지 않았습니다");
          setIsGpsLoading(false);
          return;
        }

        setWorkplaceInfo(data.workplace);

        // 2. GPS 위치 조회
        if (!navigator.geolocation) {
          setGpsError("GPS를 지원하지 않는 브라우저입니다");
          setIsGpsLoading(false);
          return;
        }

        navigator.geolocation.getCurrentPosition(
          (position) => {
            const { latitude, longitude } = position.coords;
            const distance = calculateDistance(
              latitude,
              longitude,
              data.workplace.latitude,
              data.workplace.longitude
            );
            setGpsDistance(Math.round(distance));
            setIsGpsLoading(false);
            console.log("📍 GPS 거리:", Math.round(distance), "m");
          },
          (error) => {
            console.error("GPS 오류:", error);
            switch (error.code) {
              case error.PERMISSION_DENIED:
                setGpsError("위치 권한이 거부되었습니다");
                break;
              case error.POSITION_UNAVAILABLE:
                setGpsError("위치 정보를 사용할 수 없습니다");
                break;
              case error.TIMEOUT:
                setGpsError("위치 조회 시간이 초과되었습니다");
                break;
              default:
                setGpsError("위치를 확인할 수 없습니다");
            }
            setIsGpsLoading(false);
          },
          {
            enableHighAccuracy: true,
            timeout: 10000,
            maximumAge: 0,
          }
        );
      } catch (error) {
        console.error("작업장 정보 조회 실패:", error);
        setGpsError("작업장 정보를 불러올 수 없습니다");
        setIsGpsLoading(false);
      }
    };

    // 기기 종류 감지 및 GPS 초기화
    const checkDeviceAndInitGps = () => {
      const mobile = isMobileDevice(navigator.userAgent);
      const wasMobile = isMobile;
      setIsMobile(mobile);
      console.log("📱 기기 감지:", mobile ? "모바일" : "PC");

      // 모바일로 전환되었을 때 GPS 정보 가져오기
      if (mobile && wasMobile !== true) {
        fetchWorkplaceAndGps();
      }

      // PC로 전환되었을 때 GPS 상태 초기화
      if (!mobile) {
        setGpsDistance(null);
        setWorkplaceInfo(null);
        setGpsError(null);
        setIsGpsLoading(false);
      }
    };

    // 초기 감지
    checkDeviceAndInitGps();

    // 화면 크기 변경 시 재감지 (F12 개발자 도구 모바일 모드 전환 감지)
    const handleResize = () => {
      // User-Agent 변경은 페이지 새로고침 필요하지만,
      // 개발자 도구에서 모바일 모드 전환 시 화면 크기도 변경됨
      const mobile = isMobileDevice(navigator.userAgent);
      if (mobile !== isMobile) {
        checkDeviceAndInitGps();
      }
    };

    window.addEventListener("resize", handleResize);

    return () => {
      window.removeEventListener("resize", handleResize);
    };
  }, [isMobile]);

  // 오늘 출퇴근 상태 로드
  useEffect(() => {
    const fetchTodayAttendance = async () => {
      try {
        const response = await fetch("/api/attendance/today");
        const data = await response.json();

        console.log("📅 출퇴근 상태 조회:", {
          serverDate: data.debug?.serverDate,
          serverTime: data.debug?.serverTime,
          clientDate: new Date().toISOString().split("T")[0],
          clientTime: new Date().toISOString(),
          hasRecord: data.hasRecord,
          log: data.log,
        });

        if (data.hasRecord && data.log) {
          setAttendanceState({
            logId: data.log.id,
            hasClockedIn: !!data.log.clock_in,
            hasClockedOut: !!data.log.clock_out,
          });
        } else {
          // 오늘 출근 기록이 없으면 상태 초기화
          setAttendanceState({
            logId: null,
            hasClockedIn: false,
            hasClockedOut: false,
          });
        }
      } catch (error) {
        console.error("출퇴근 상태를 불러오는데 실패했습니다:", error);
      }
    };

    // 어제 미처리된 출근 기록 자동 퇴근 처리 후 오늘 상태 조회
    const initAttendance = async () => {
      try {
        // 먼저 자동 퇴근 처리 (어제 퇴근하지 않은 기록이 있으면 처리)
        console.log("🔄 자동 퇴근 처리 확인 중...");
        await fetch("/api/attendance/auto-clock-out", { method: "POST" });
      } catch (error) {
        console.error("자동 퇴근 처리 실패:", error);
      }
      // 그 후 오늘 출퇴근 상태 조회
      await fetchTodayAttendance();
    };

    initAttendance();

    // 한국 시간 기준으로 날짜 문자열 반환
    const getKSTDateString = () => {
      const now = new Date();
      const kstOffset = 9 * 60;
      const utcTime = now.getTime() + now.getTimezoneOffset() * 60000;
      const kstTime = new Date(utcTime + kstOffset * 60000);
      return kstTime.toISOString().split("T")[0];
    };

    let lastDate = getKSTDateString();

    // 날짜 변경 체크 및 상태 업데이트 함수
    const checkAndUpdateAttendance = async () => {
      const currentDate = getKSTDateString();
      if (currentDate !== lastDate) {
        console.log("🔄 날짜 변경 감지 (KST 기준):", {
          이전날짜: lastDate,
          현재날짜: currentDate,
        });
        lastDate = currentDate;

        // 자동 퇴근 처리 (어제 미처리 기록이 있으면 API에서 처리)
        // 조건문 없이 무조건 호출 (closure 문제 방지, API가 자체적으로 판단)
        console.log("⏰ 자동 퇴근 처리 시작");
        try {
          await fetch("/api/attendance/auto-clock-out", {
            method: "POST",
          });
          console.log("✅ 자동 퇴근 처리 완료");
        } catch (error) {
          console.error("자동 퇴근 처리 실패:", error);
        }

        // 새로운 날짜의 출근 기록 조회
        await fetchTodayAttendance();
      }
    };

    // 1분마다 날짜 변경 체크
    const interval = setInterval(checkAndUpdateAttendance, 60000);

    // 브라우저 탭/앱이 다시 활성화될 때 상태 체크 (모바일 포함)
    const handleVisibilityChange = async () => {
      if (document.visibilityState === "visible") {
        console.log("👀 브라우저 활성화 - 출퇴근 상태 재조회");
        // 먼저 자동 퇴근 처리 (어제 퇴근하지 않은 기록이 있으면 처리)
        try {
          await fetch("/api/attendance/auto-clock-out", { method: "POST" });
        } catch (error) {
          console.error("자동 퇴근 처리 실패:", error);
        }
        checkAndUpdateAttendance();
        fetchTodayAttendance();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      clearInterval(interval);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []); // 최초 마운트 시에만 실행 (자동 퇴근 API가 자체적으로 판단)

  const handleLogout = async () => {
    setShowLogoutModal(false);
    await logout();
  };

  const handleClockIn = async () => {
    setIsClockLoading(true);
    try {
      const response = await fetch("/api/attendance/clock-in", {
        method: "POST",
      });

      const data = await response.json();

      if (data.success && data.log) {
        setAttendanceState({
          logId: data.log.id,
          hasClockedIn: true,
          hasClockedOut: false,
        });
      } else if (data.error) {
        alert(data.error);
      }
    } catch (error) {
      console.error("출근 처리 실패:", error);
      alert("출근 처리에 실패했습니다.");
    } finally {
      setIsClockLoading(false);
    }
  };

  const handleClockOut = async () => {
    if (!attendanceState.logId) return;

    setIsClockLoading(true);
    try {
      const response = await fetch("/api/attendance/clock-out", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          logId: attendanceState.logId,
        }),
      });

      const data = await response.json();

      if (data.cancelled) {
        // 1분 이내 취소
        alert(data.message);
        // 상태를 초기화 (출근 기록 삭제됨)
        setAttendanceState({
          logId: null,
          hasClockedIn: false,
          hasClockedOut: false,
        });
      } else if (data.success && data.log) {
        // 정상 퇴근 또는 퇴근시간 수정
        setAttendanceState({
          ...attendanceState,
          hasClockedOut: true,
        });
        // 퇴근시간 수정인 경우 메시지 표시
        if (data.message) {
          alert(data.message);
        }
      } else if (data.error) {
        alert(data.error);
      }
    } catch (error) {
      console.error("퇴근 처리 실패:", error);
      alert("퇴근 처리에 실패했습니다.");
    } finally {
      setIsClockLoading(false);
    }
  };

  return (
    <DashboardContent
      pathname={pathname}
      isMobileMenuOpen={isMobileMenuOpen}
      setIsMobileMenuOpen={setIsMobileMenuOpen}
      currentUserName={currentUserName}
      currentUserRole={currentUserRole}
      isEvaluationPeriod={isEvaluationPeriod}
      isMobile={isMobile}
      isGpsLoading={isGpsLoading}
      gpsError={gpsError}
      gpsDistance={gpsDistance}
      workplaceInfo={workplaceInfo}
      attendanceState={attendanceState}
      isClockLoading={isClockLoading}
      handleClockIn={handleClockIn}
      handleClockOut={handleClockOut}
      showLogoutModal={showLogoutModal}
      setShowLogoutModal={setShowLogoutModal}
      handleLogout={handleLogout}
      badgeCounts={badgeCounts}
    >
      {children}
    </DashboardContent>
  );
}

function DashboardContent({
  children,
  pathname,
  isMobileMenuOpen,
  setIsMobileMenuOpen,
  currentUserName,
  currentUserRole,
  isEvaluationPeriod,
  isMobile,
  isGpsLoading,
  gpsError,
  gpsDistance,
  workplaceInfo,
  attendanceState,
  isClockLoading,
  handleClockIn,
  handleClockOut,
  showLogoutModal,
  setShowLogoutModal,
  handleLogout,
  badgeCounts,
}: {
  children: React.ReactNode;
  pathname: string;
  isMobileMenuOpen: boolean;
  setIsMobileMenuOpen: (v: boolean) => void;
  currentUserName: string;
  currentUserRole: string;
  isEvaluationPeriod: boolean;
  isMobile: boolean | null;
  isGpsLoading: boolean;
  gpsError: string | null;
  gpsDistance: number | null;
  workplaceInfo: { id: string; name: string; latitude: number; longitude: number; radius_meter: number } | null;
  attendanceState: { logId: string | null; hasClockedIn: boolean; hasClockedOut: boolean };
  isClockLoading: boolean;
  handleClockIn: () => void;
  handleClockOut: () => void;
  showLogoutModal: boolean;
  setShowLogoutModal: (v: boolean) => void;
  handleLogout: () => void;
  badgeCounts: { leave: number; overtime: number };
}) {
  const handleNavClick = (_e: React.MouseEvent, _href: string) => {
    setIsMobileMenuOpen(false);
  };

  return (
    <div className="flex min-h-screen">
      {/* 모바일 메뉴 버튼 (모바일에서만 표시) */}
      <button
        onClick={() => setIsMobileMenuOpen(true)}
        className="md:hidden fixed top-4 left-4 z-40 p-2 rounded-lg text-white shadow-lg transition-all hover:opacity-90"
        style={{ backgroundColor: "var(--color-digiwood-green)" }}
        aria-label="메뉴 열기"
      >
        <Menu size={24} />
      </button>

      {/* 모바일 오버레이 (모바일에서 메뉴 열릴 때만 표시) */}
      {isMobileMenuOpen && (
        <div
          className="md:hidden fixed inset-0 bg-black/50 z-40 transition-opacity duration-300"
          onClick={() => setIsMobileMenuOpen(false)}
        />
      )}

      {/* 사이드바 */}
      <aside
        className={`
          w-64 fixed h-full text-white flex flex-col z-50
          transition-transform duration-300 ease-in-out
          md:translate-x-0
          ${isMobileMenuOpen ? "translate-x-0" : "-translate-x-full"}
        `}
        style={{ backgroundColor: "var(--color-digiwood-green)" }}
      >
        {/* 모바일 닫기 버튼 */}
        <button
          onClick={() => setIsMobileMenuOpen(false)}
          className="md:hidden absolute top-4 right-4 p-2 rounded-lg hover:bg-white/10 transition-all"
          aria-label="메뉴 닫기"
        >
          <X size={20} />
        </button>

        {/* 로고/타이틀 */}
        <div className="p-4 md:p-6 border-b border-white/10">
          <h1 className="text-lg md:text-xl font-bold">HR System</h1>
          <p className="text-xs md:text-sm text-white/70 mt-1">인사관리 시스템</p>
          {currentUserName && (
            <p className="text-xs md:text-sm text-white mt-2 font-medium">
              {currentUserName}님 환영합니다
            </p>
          )}
        </div>

        {/* 메뉴 */}
        <nav className="p-3 md:p-4 flex-1 overflow-y-auto">
          <ul className="space-y-1">
            {menuItems.map((item) => {
              const Icon = item.icon;
              const isActive = pathname === item.href;

              return (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    prefetch={false}
                    onClick={(e) => handleNavClick(e, item.href)}
                    className={`flex items-center gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg transition-all duration-200 hover:bg-white/10 ${
                      isActive ? "bg-white/20" : ""
                    }`}
                  >
                    <Icon size={18} className="md:w-5 md:h-5" />
                    <span className="font-medium text-sm md:text-base">{item.name}</span>
                    {item.href === "/dashboard/vacation" && badgeCounts.leave > 0 && (currentUserRole === "super_admin" || currentUserRole === "manager") && (
                      <span className="ml-auto bg-red-500 text-white text-[10px] min-w-[18px] h-[18px] flex items-center justify-center px-1 rounded-full font-bold">
                        {badgeCounts.leave}
                      </span>
                    )}
                    {item.href === "/dashboard/attendance" && badgeCounts.overtime > 0 && (currentUserRole === "super_admin" || currentUserRole === "manager") && (
                      <span className="ml-auto bg-red-500 text-white text-[10px] min-w-[18px] h-[18px] flex items-center justify-center px-1 rounded-full font-bold">
                        {badgeCounts.overtime}
                      </span>
                    )}
                  </Link>
                </li>
              );
            })}
          </ul>

          {/* 기간 한정 특별 메뉴 (인사평가) - 총괄책임자는 항상 표시 */}
          {(isEvaluationPeriod || currentUserRole === "super_admin") && (
            <div className="mt-4 pt-4 border-t border-white/10">
              <p className="text-xs text-white/50 mb-2 px-3">
                {currentUserRole === "super_admin" ? "인사평가 관리" : "기간 한정"}
              </p>
              <ul className="space-y-1">
                {specialMenuItems.map((item) => {
                  const Icon = item.icon;
                  const isActive = pathname === item.href;

                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        prefetch={false}
                        onClick={(e) => handleNavClick(e, item.href)}
                        className={`flex items-center gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg transition-all duration-200 hover:bg-yellow-500/20 ${
                          isActive ? "bg-yellow-500/30" : ""
                        }`}
                        style={{ color: "#fef08a" }}
                      >
                        <Icon size={18} className="md:w-5 md:h-5" />
                        <span className="font-medium text-sm md:text-base">
                          {currentUserRole === "super_admin" ? "인사평가 관리" : item.name}
                        </span>
                        {isEvaluationPeriod && currentUserRole !== "super_admin" && (
                          <span className="ml-auto bg-yellow-500 text-yellow-900 text-[10px] px-1.5 py-0.5 rounded font-bold">
                            NEW
                          </span>
                        )}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          )}
        </nav>

        {/* 출퇴근 버튼 */}
        <div className="p-3 md:p-4">
          {/* PC 접속 시: 비활성화 + 경고 문구 */}
          {isMobile === false && (
            <div className="text-center">
              <button
                disabled
                className="w-full flex items-center justify-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg font-medium text-sm md:text-base cursor-not-allowed"
                style={{ backgroundColor: "#9ca3af", color: "#fff" }}
              >
                <Clock size={18} className="md:w-5 md:h-5" />
                <span>출퇴근</span>
              </button>
              <p className="text-red-400 text-xs mt-2 font-medium">
                ※ 모바일에서만 출퇴근이 가능합니다
              </p>
            </div>
          )}

          {/* 모바일 접속 시: GPS 거리 표시 + 버튼 */}
          {isMobile === true && (
            <div className="space-y-2">
              {/* GPS 상태 표시 */}
              <div className="text-center text-xs">
                {isGpsLoading && (
                  <p className="text-white/70">위치 확인 중...</p>
                )}
                {gpsError && (
                  <p className="text-red-400 font-medium">{gpsError}</p>
                )}
                {gpsDistance !== null && workplaceInfo && (
                  <p className={`font-medium ${
                    gpsDistance <= workplaceInfo.radius_meter
                      ? "text-green-400"
                      : "text-yellow-400"
                  }`}>
                    📍 {workplaceInfo.name}: {gpsDistance}m
                    {gpsDistance > workplaceInfo.radius_meter && (
                      <span className="block text-red-400">
                        (허용 범위: {workplaceInfo.radius_meter}m)
                      </span>
                    )}
                  </p>
                )}
              </div>

              {/* 출퇴근 버튼 */}
              {!attendanceState.hasClockedIn ? (
                <button
                  onClick={handleClockIn}
                  disabled={
                    isClockLoading ||
                    isGpsLoading ||
                    gpsError !== null ||
                    gpsDistance === null ||
                    !!(workplaceInfo && gpsDistance !== null && gpsDistance > workplaceInfo.radius_meter)
                  }
                  className="w-full flex items-center justify-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg transition-all duration-200 hover:opacity-90 active:scale-95 text-white font-medium disabled:opacity-50 disabled:cursor-not-allowed text-sm md:text-base"
                  style={{ backgroundColor: "#2598ff" }}
                >
                  <Clock size={18} className="md:w-5 md:h-5" />
                  <span>{isClockLoading ? "처리중..." : "출근"}</span>
                </button>
              ) : (
                <button
                  onClick={handleClockOut}
                  disabled={
                    isClockLoading ||
                    isGpsLoading ||
                    gpsError !== null ||
                    gpsDistance === null ||
                    !!(workplaceInfo && gpsDistance !== null && gpsDistance > workplaceInfo.radius_meter)
                  }
                  className="w-full flex items-center justify-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg transition-all duration-200 hover:opacity-90 active:scale-95 font-medium disabled:opacity-50 disabled:cursor-not-allowed text-sm md:text-base"
                  style={{ backgroundColor: "#ffe389", color: "#333" }}
                >
                  <Clock size={18} className="md:w-5 md:h-5" />
                  <span>
                    {isClockLoading
                      ? "처리중..."
                      : attendanceState.hasClockedOut
                      ? "퇴근시간 수정"
                      : "퇴근"}
                  </span>
                </button>
              )}
            </div>
          )}

          {/* 기기 감지 중 */}
          {isMobile === null && (
            <button
              disabled
              className="w-full flex items-center justify-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg font-medium text-sm md:text-base cursor-not-allowed"
              style={{ backgroundColor: "#9ca3af", color: "#fff" }}
            >
              <Clock size={18} className="md:w-5 md:h-5" />
              <span>확인 중...</span>
            </button>
          )}
        </div>

        {/* 로그아웃 버튼 */}
        <div className="p-3 md:p-4 border-t border-white/10">
          <button
            onClick={() => setShowLogoutModal(true)}
            className="w-full flex items-center justify-center gap-2 md:gap-3 px-3 md:px-4 py-2 md:py-3 rounded-lg transition-all duration-200 hover:opacity-90 active:scale-95 text-white font-medium text-sm md:text-base"
            style={{ backgroundColor: "#cd0007" }}
          >
            <LogOut size={18} className="md:w-5 md:h-5" />
            <span>로그아웃</span>
          </button>
        </div>

        {/* 하단 정보 */}
        <div className="p-3 md:p-6 border-t border-white/10">
          <div className="text-xs text-white/60">
            <p>v1.0.0</p>
            <p className="mt-1">© 2026</p>
          </div>
        </div>
      </aside>

      {/* 메인 콘텐츠 */}
      <main className="flex-1 w-full md:ml-64 bg-gray-50">{children}</main>

      {/* 로그아웃 확인 모달 */}
      {showLogoutModal && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
          <div className="bg-white rounded-xl shadow-lg p-6 w-full max-w-sm mx-4">
            <h3 className="text-lg font-bold text-gray-800 mb-4">
              로그아웃 하시겠습니까?
            </h3>
            <div className="flex gap-3">
              <button
                onClick={() => setShowLogoutModal(false)}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-medium"
              >
                취소
              </button>
              <button
                onClick={handleLogout}
                className="flex-1 px-4 py-2 text-white rounded-lg transition-all hover:opacity-90 active:scale-95 font-medium"
                style={{ backgroundColor: "#cd0007" }}
              >
                확인
              </button>
            </div>
          </div>
        </div>
      )}

      {/* 슬라임봇 도우미 */}
      <SlimeBot />
    </div>
  );
}
