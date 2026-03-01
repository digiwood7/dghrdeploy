export type Employee = {
  id: string; // UUID - Supabase Auth User ID
  employee_number: string;
  name: string;
  email: string; // 필수 입력
  password: string; // 필수 입력 - 보안 주의: 실제 운영 시 해시 처리 필요
  department_id: string;
  position: string;
  role: "user" | "manager" | "super_admin"; // user: 사용자, manager: 관리자(팀단위), super_admin: 총괄책임자(전체)
  join_date: string;
  leave_start_date: string | null; // 연차 산정 기준일 (입사일과 다를 수 있음)
  check_in_location_id: string | null; // 출퇴근 위치 (작업장 ID)
  // 근무시간 정보
  work_start_time: string | null; // 출근 기준 시간 (예: "09:00:00")
  work_end_time: string | null; // 퇴근 기준 시간 (예: "18:00:00")
  break_start_time: string | null; // 휴게 시작 시간 (예: "12:00:00")
  break_end_time: string | null; // 휴게 종료 시간 (예: "13:00:00")
  // 개인 신상 정보
  phone_number: string | null;
  address: string | null;
  resident_id: string | null; // 보안 주의: 실제 운영 시 암호화 필요
  // 급여 및 계약 정보
  bank_name: string | null;
  account_number: string | null;
  base_salary: number | null;
  meal_allowance: number | null;
  transportation_allowance: number | null;
  ordinary_wage: number | null; // 시간당 통상임금 (기본급+식대+교통비)/209
  created_at?: string;
  updated_at?: string;
};

export type EmployeeInsert = Omit<Employee, "id" | "created_at" | "updated_at">;
export type EmployeeUpdate = Partial<EmployeeInsert>;
