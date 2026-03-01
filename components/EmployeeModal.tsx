"use client";

import { useState, useEffect } from "react";
import { X, Key, Wallet } from "lucide-react";
import ChangePasswordModal from "./ChangePasswordModal";
import SalaryInfoModal from "./SalaryInfoModal";
import { checkEmployeeNumberExists, getWorkplaces } from "@/lib/api/client";
import type { Employee } from "@/types/employee";
import type { Department } from "@/types/department";
import type { Workplace } from "@/types/workplace";

interface EmployeeModalProps {
  employee: Employee | null;
  departments: Department[];
  currentUserRole?: string | null;
  onClose: () => void;
  onSave: (employee: Omit<Employee, "id" | "password"> & { password?: string }) => void;
}

// 10분 단위 시간 옵션 생성 (00:00 ~ 23:50)
const TIME_OPTIONS = (() => {
  const options = [];
  for (let hour = 0; hour < 24; hour++) {
    for (let minute = 0; minute < 60; minute += 10) {
      const h = hour.toString().padStart(2, "0");
      const m = minute.toString().padStart(2, "0");
      options.push(`${h}:${m}`);
    }
  }
  return options;
})();

// "HH:MM:SS" 또는 "HH:MM" 형식을 "HH:MM" 형식으로 변환
const formatTimeToHHMM = (time: string | null | undefined, defaultValue: string): string => {
  if (!time) return defaultValue;
  const parts = time.split(":");
  if (parts.length >= 2) {
    return `${parts[0].padStart(2, "0")}:${parts[1].padStart(2, "0")}`;
  }
  return defaultValue;
};

export default function EmployeeModal({
  employee,
  departments,
  currentUserRole,
  onClose,
  onSave,
}: EmployeeModalProps) {
  // 총괄책임자가 아니면 권한 수정 불가
  const canEditRole = currentUserRole === "super_admin";
  const [employeeNumber, setEmployeeNumber] = useState("");
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [departmentId, setDepartmentId] = useState("");
  const [position, setPosition] = useState("");
  const [role, setRole] = useState<"user" | "manager" | "super_admin">("user");
  const [joinDate, setJoinDate] = useState("");
  const [leaveStartDate, setLeaveStartDate] = useState("");
  const [checkInLocationId, setCheckInLocationId] = useState("");
  const [workplaces, setWorkplaces] = useState<Workplace[]>([]);
  const [phoneNumber, setPhoneNumber] = useState("");
  const [address, setAddress] = useState("");
  const [residentId, setResidentId] = useState("");
  const [bankName, setBankName] = useState("");
  const [accountNumber, setAccountNumber] = useState("");
  const [baseSalary, setBaseSalary] = useState("");
  const [mealAllowance, setMealAllowance] = useState("");
  const [transportationAllowance, setTransportationAllowance] = useState("");
  const [ordinaryWage, setOrdinaryWage] = useState<number>(0);
  const [workStartTime, setWorkStartTime] = useState("09:00");
  const [workEndTime, setWorkEndTime] = useState("18:00");
  const [breakStartTime, setBreakStartTime] = useState("12:00");
  const [breakEndTime, setBreakEndTime] = useState("13:00");
  const [showPasswordModal, setShowPasswordModal] = useState(false);
  const [showSalaryModal, setShowSalaryModal] = useState(false);

  // 작업장 목록 조회
  useEffect(() => {
    const fetchWorkplaces = async () => {
      try {
        const data = await getWorkplaces();
        setWorkplaces(data);
      } catch (error) {
        console.error("작업장 목록을 불러오는데 실패했습니다:", error);
      }
    };
    fetchWorkplaces();
  }, []);

  useEffect(() => {
    if (employee) {
      setEmployeeNumber(employee.employee_number);
      setName(employee.name);
      setEmail(employee.email);
      setPassword(""); // 보안을 위해 기존 비밀번호는 표시하지 않음
      setDepartmentId(employee.department_id);
      setPosition(employee.position);
      setRole(employee.role);
      setJoinDate(employee.join_date);
      setLeaveStartDate(employee.leave_start_date || "");
      setCheckInLocationId(employee.check_in_location_id || "");
      setPhoneNumber(employee.phone_number || "");
      setAddress(employee.address || "");
      setResidentId(employee.resident_id || "");
      setBankName(employee.bank_name || "");
      setAccountNumber(employee.account_number || "");
      setBaseSalary(employee.base_salary?.toString() || "");
      setMealAllowance(employee.meal_allowance?.toString() || "");
      setTransportationAllowance(employee.transportation_allowance?.toString() || "");
      setOrdinaryWage(employee.ordinary_wage || 0);
      setWorkStartTime(formatTimeToHHMM(employee.work_start_time, "09:00"));
      setWorkEndTime(formatTimeToHHMM(employee.work_end_time, "18:00"));
      setBreakStartTime(formatTimeToHHMM(employee.break_start_time, "12:00"));
      setBreakEndTime(formatTimeToHHMM(employee.break_end_time, "13:00"));
    } else {
      setEmployeeNumber("");
      setName("");
      setEmail("");
      setPassword("");
      setDepartmentId(departments[0]?.id || "");
      setPosition("");
      setRole("user");
      setJoinDate("");
      setLeaveStartDate("");
      setCheckInLocationId("");
      setPhoneNumber("");
      setAddress("");
      setResidentId("");
      setBankName("");
      setAccountNumber("");
      setBaseSalary("");
      setMealAllowance("");
      setTransportationAllowance("");
      setOrdinaryWage(0);
      setWorkStartTime("09:00");
      setWorkEndTime("18:00");
      setBreakStartTime("12:00");
      setBreakEndTime("13:00");
    }
  }, [employee, departments]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!employeeNumber.trim()) {
      alert("사원번호를 입력해주세요.");
      return;
    }

    // 사번 중복 체크
    const isDuplicate = await checkEmployeeNumberExists(
      employeeNumber.trim(),
      employee?.id
    );
    if (isDuplicate) {
      alert("사번이 중복되었습니다.");
      return;
    }

    if (!name.trim()) {
      alert("이름을 입력해주세요.");
      return;
    }

    if (!email.trim()) {
      alert("이메일 주소를 입력해주세요.");
      return;
    }

    // 신규 직원인 경우에만 비밀번호 필수 체크
    if (!employee && !password.trim()) {
      alert("비밀번호를 설정해주세요.");
      return;
    }

    if (!departmentId) {
      alert("부서를 선택해주세요.");
      return;
    }

    if (!position.trim()) {
      alert("직급을 입력해주세요.");
      return;
    }

    if (!joinDate) {
      alert("입사일을 입력해주세요.");
      return;
    }

    if (!workStartTime.trim()) {
      alert("출근 기준 시간을 입력해주세요.");
      return;
    }

    if (!workEndTime.trim()) {
      alert("퇴근 기준 시간을 입력해주세요.");
      return;
    }

    if (!breakStartTime.trim()) {
      alert("휴게 시작 시간을 입력해주세요.");
      return;
    }

    if (!breakEndTime.trim()) {
      alert("휴게 종료 시간을 입력해주세요.");
      return;
    }

    onSave({
      employee_number: employeeNumber.trim(),
      name: name.trim(),
      email: email.trim(),
      // 기존 직원이고 비밀번호가 비어있으면 필드 자체를 제외 (이중 해싱 방지)
      ...(employee && !password.trim() ? {} : { password: password.trim() }),
      department_id: departmentId,
      position: position.trim(),
      role,
      join_date: joinDate,
      leave_start_date: leaveStartDate.trim() || joinDate, // 미입력 시 입사일 사용
      check_in_location_id: checkInLocationId || null,
      phone_number: phoneNumber.trim() || null,
      address: address.trim() || null,
      resident_id: residentId.trim() || null,
      bank_name: bankName.trim() || null,
      account_number: accountNumber.trim() || null,
      base_salary: baseSalary ? parseFloat(baseSalary) : null,
      meal_allowance: mealAllowance ? parseFloat(mealAllowance) : null,
      transportation_allowance: transportationAllowance ? parseFloat(transportationAllowance) : null,
      ordinary_wage: ordinaryWage || null,
      work_start_time: workStartTime.trim() || null,
      work_end_time: workEndTime.trim() || null,
      break_start_time: breakStartTime.trim() || null,
      break_end_time: breakEndTime.trim() || null,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-start justify-center z-50 overflow-y-auto px-2 py-2 md:px-4 md:py-4">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-2xl">
        <div className="flex items-center justify-between p-2 md:p-3 border-b border-gray-200">
          <h2 className="text-base md:text-lg font-bold text-gray-800">
            {employee ? "직원 수정" : "직원 추가"}
          </h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition"
          >
            <X size={16} className="text-gray-600 md:w-[18px] md:h-[18px]" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-2 md:p-3" autoComplete="off">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-1.5 md:gap-2">
            {/* 기본 정보 */}
            <div className="col-span-2">
              <h3 className="text-sm md:text-base font-semibold text-gray-800 mb-1 md:mb-2">기본 정보</h3>
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                사원번호 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={employeeNumber}
                onChange={(e) => setEmployeeNumber(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="예: EMP001"
              />
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                이름 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="예: 홍길동"
              />
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                이메일 주소 <span className="text-red-500">*</span>
              </label>
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="예: user@example.com"
              />
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                로그인 비밀번호 <span className="text-red-500">*</span>
              </label>
              <button
                type="button"
                onClick={() => setShowPasswordModal(true)}
                className="w-full px-2 md:px-4 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg hover:bg-gray-50 transition flex items-center justify-between text-left"
              >
                <span className="text-gray-600">
                  {employee
                    ? password ? "비밀번호 변경됨" : "비밀번호 변경하기"
                    : password ? "비밀번호 설정됨" : "비밀번호 설정하기"
                  }
                </span>
                <Key size={16} className="text-gray-400" />
              </button>
              {password && (
                <p className="text-xs text-green-600 mt-0.5">
                  ✓ 새 비밀번호가 설정되었습니다
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                부서 <span className="text-red-500">*</span>
              </label>
              <select
                value={departmentId}
                onChange={(e) => setDepartmentId(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">부서 선택</option>
                {departments.map((dept) => (
                  <option key={dept.id} value={dept.id}>
                    {dept.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                직급 <span className="text-red-500">*</span>
              </label>
              <input
                type="text"
                value={position}
                onChange={(e) => setPosition(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="예: 대리"
              />
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                권한 <span className="text-red-500">*</span>
              </label>
              <select
                value={role}
                onChange={(e) => setRole(e.target.value as "user" | "manager" | "super_admin")}
                disabled={!canEditRole}
                className={`w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 ${
                  !canEditRole
                    ? "bg-gray-100 border-gray-200 text-gray-500 cursor-not-allowed"
                    : "border-gray-300"
                }`}
              >
                <option value="user">사용자</option>
                <option value="manager">관리자</option>
                <option value="super_admin">총괄책임자</option>
              </select>
              {!canEditRole && (
                <p className="text-xs text-gray-400 mt-0.5">
                  권한 변경은 총괄책임자만 가능합니다
                </p>
              )}
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                입사일 <span className="text-red-500">*</span>
              </label>
              <input
                type="date"
                value={joinDate}
                onChange={(e) => setJoinDate(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              />
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                연차 계산 기준일
              </label>
              <input
                type="date"
                value={leaveStartDate || joinDate}
                onChange={(e) => setLeaveStartDate(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="미입력시 입사일로 설정됩니다"
              />
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                출퇴근 위치
              </label>
              <select
                value={checkInLocationId}
                onChange={(e) => setCheckInLocationId(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
              >
                <option value="">위치 선택 (선택사항)</option>
                {workplaces.map((workplace) => (
                  <option key={workplace.id} value={workplace.id}>
                    {workplace.name}
                  </option>
                ))}
              </select>
            </div>

            {/* 근무시간 정보 */}
            <div className="col-span-2 mt-0.5 md:mt-1">
              <h3 className="text-sm md:text-base font-semibold text-gray-800 mb-1 md:mb-2">근무시간 정보</h3>
            </div>

            <div className="col-span-2">
              <div className="grid grid-cols-4 gap-1 md:gap-2">
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-0.5">
                    출근 <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={workStartTime}
                    onChange={(e) => setWorkStartTime(e.target.value)}
                    className="w-full px-0.5 md:px-1 py-1 md:py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-0.5">
                    퇴근 <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={workEndTime}
                    onChange={(e) => setWorkEndTime(e.target.value)}
                    className="w-full px-0.5 md:px-1 py-1 md:py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-0.5">
                    휴게시작 <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={breakStartTime}
                    onChange={(e) => setBreakStartTime(e.target.value)}
                    className="w-full px-0.5 md:px-1 py-1 md:py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-0.5">
                    휴게종료 <span className="text-red-500">*</span>
                  </label>
                  <select
                    value={breakEndTime}
                    onChange={(e) => setBreakEndTime(e.target.value)}
                    className="w-full px-0.5 md:px-1 py-1 md:py-1.5 text-xs border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  >
                    {TIME_OPTIONS.map((time) => (
                      <option key={time} value={time}>{time}</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>

            {/* 개인 신상 정보 */}
            <div className="col-span-2 mt-0.5 md:mt-1">
              <h3 className="text-sm md:text-base font-semibold text-gray-800 mb-1 md:mb-2">개인 신상 정보</h3>
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                전화번호
              </label>
              <input
                type="tel"
                value={phoneNumber}
                onChange={(e) => setPhoneNumber(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="예: 010-1234-5678"
              />
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                주민등록번호
              </label>
              <input
                type="text"
                value={residentId}
                onChange={(e) => setResidentId(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="예: 123456-1234567"
              />
            </div>

            <div className="col-span-2">
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-0.5 md:mb-1">
                주소
              </label>
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                className="w-full px-2 md:px-3 py-1.5 md:py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="예: 서울시 강남구 테헤란로 123"
              />
            </div>

            {/* 급여 및 계약 정보 */}
            <div className="col-span-2 mt-0.5 md:mt-1">
              <button
                type="button"
                onClick={() => setShowSalaryModal(true)}
                className="flex items-center gap-1 hover:underline transition"
              >
                <Wallet size={14} className="text-blue-600" />
                <span className="text-sm font-medium text-blue-600">급여 및 계약 정보</span>
              </button>
            </div>
          </div>

          <div className="flex gap-2 pt-1.5 md:pt-2 mt-1.5 md:mt-2 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-2 md:px-3 py-1.5 md:py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition text-xs md:text-sm"
            >
              취소
            </button>
            <button
              type="submit"
              className="flex-1 px-2 md:px-3 py-1.5 md:py-2 text-white rounded-lg hover:opacity-90 transition text-xs md:text-sm"
              style={{ backgroundColor: "var(--color-digiwood-green)" }}
            >
              {employee ? "수정" : "추가"}
            </button>
          </div>
        </form>
      </div>

      {/* 비밀번호 변경 모달 */}
      {showPasswordModal && (
        <ChangePasswordModal
          onClose={() => setShowPasswordModal(false)}
          onSave={(currentPassword, newPassword) => {
            setPassword(newPassword);
            setShowPasswordModal(false);
          }}
          isNewEmployee={!employee}
          employeeId={employee?.id}
        />
      )}

      {/* 급여 및 계약 정보 모달 */}
      {showSalaryModal && (
        <SalaryInfoModal
          bankName={bankName}
          accountNumber={accountNumber}
          baseSalary={baseSalary}
          mealAllowance={mealAllowance}
          transportationAllowance={transportationAllowance}
          currentUserRole={currentUserRole as "user" | "manager" | "super_admin" | undefined}
          onClose={() => setShowSalaryModal(false)}
          onSave={(data) => {
            setBankName(data.bankName);
            setAccountNumber(data.accountNumber);
            setBaseSalary(data.baseSalary);
            setMealAllowance(data.mealAllowance);
            setTransportationAllowance(data.transportationAllowance);
            setOrdinaryWage(data.ordinaryWage);
            setShowSalaryModal(false);
          }}
        />
      )}
    </div>
  );
}
