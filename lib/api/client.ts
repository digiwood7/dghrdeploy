// 클라이언트 컴포넌트에서 API 호출을 위한 유틸리티 함수
// 제너릭 팩토리 패턴으로 CRUD 코드 중복 제거

import type { Employee, EmployeeInsert, EmployeeUpdate } from "@/types/employee";
import type { Department, DepartmentInsert, DepartmentUpdate } from "@/types/department";
import type { LeaveRequest, LeaveRequestInsert, LeaveRequestUpdate, LeaveBalance } from "@/types/leave";
import type { Workplace, WorkplaceInsert, WorkplaceUpdate } from "@/types/workplace";
import type { AttendanceLog, AttendanceLogInsert, AttendanceLogUpdate } from "@/types/attendance";
import type { OvertimeRequest, OvertimeRequestInsert, OvertimeRequestUpdate } from "@/types/overtime";
import type { KpiSetting, KpiSettingInsert, KpiSettingUpdate, KpiCompanyActual, KpiCompanyActualUpsert, KpiRecord, KpiRecordUpsert } from "@/types/kpi";

// ============================================
// 공통 fetch 헬퍼
// ============================================

async function apiFetch<T = unknown>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || "API 요청 실패");
  }
  return res.json() as Promise<T>;
}

const JSON_HEADERS = { "Content-Type": "application/json" } as const;

// ============================================
// CRUD 팩토리 (내부 사용)
// ============================================

function createCrudApi<T, TInsert, TUpdate>(config: {
  basePath: string;
  listKey: string;
  singularKey: string;
}) {
  const { basePath, listKey, singularKey } = config;

  return {
    getAll: async (): Promise<T[]> => {
      const data = await apiFetch<Record<string, T[]>>(basePath);
      return data[listKey];
    },
    getById: async (id: string): Promise<T | null> => {
      const data = await apiFetch<Record<string, T | null>>(`${basePath}/${id}`);
      return data[singularKey];
    },
    create: async (item: TInsert): Promise<T> => {
      const data = await apiFetch<Record<string, T>>(basePath, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify(item),
      });
      return data[singularKey];
    },
    update: async (id: string, updates: TUpdate): Promise<T> => {
      const data = await apiFetch<Record<string, T>>(`${basePath}/${id}`, {
        method: "PUT",
        headers: JSON_HEADERS,
        body: JSON.stringify(updates),
      });
      return data[singularKey];
    },
    remove: async (id: string): Promise<void> => {
      await apiFetch(`${basePath}/${id}`, { method: "DELETE" });
    },
    bulkDelete: async (ids: string[]): Promise<void> => {
      await apiFetch(`${basePath}/bulk-delete`, {
        method: "POST",
        headers: JSON_HEADERS,
        body: JSON.stringify({ ids }),
      });
    },
  };
}

// ============================================
// 직원 API
// ============================================

const employeeApi = createCrudApi<Employee, EmployeeInsert, EmployeeUpdate>({
  basePath: "/api/employees",
  listKey: "employees",
  singularKey: "employee",
});

export const getEmployees = employeeApi.getAll;
export const getEmployeeById = employeeApi.getById;
export const createEmployee = employeeApi.create;
export const updateEmployee = employeeApi.update;
export const deleteEmployee = employeeApi.remove;
export const deleteEmployees = employeeApi.bulkDelete;

export async function checkEmployeeNumberExists(employeeNumber: string, excludeId?: string): Promise<boolean> {
  const params = new URLSearchParams({ employeeNumber });
  if (excludeId) params.append("excludeId", excludeId);
  const data = await apiFetch<{ exists: boolean }>(`/api/employees/check-number?${params}`);
  return data.exists;
}

// ============================================
// 부서 API
// ============================================

const departmentApi = createCrudApi<Department, DepartmentInsert, DepartmentUpdate>({
  basePath: "/api/departments",
  listKey: "departments",
  singularKey: "department",
});

export const getDepartments = departmentApi.getAll;
export const createDepartment = departmentApi.create;
export const updateDepartment = departmentApi.update;
export const deleteDepartment = departmentApi.remove;
export const deleteDepartments = departmentApi.bulkDelete;

// ============================================
// 휴가 API
// ============================================

const leaveRequestApi = createCrudApi<LeaveRequest, LeaveRequestInsert, LeaveRequestUpdate>({
  basePath: "/api/leave-requests",
  listKey: "leaveRequests",
  singularKey: "leaveRequest",
});

export const getLeaveRequests = leaveRequestApi.getAll;
export const createLeaveRequest = leaveRequestApi.create;
export const updateLeaveRequest = leaveRequestApi.update;
export const deleteLeaveRequest = leaveRequestApi.remove;
export const deleteLeaveRequests = leaveRequestApi.bulkDelete;

export async function getLeaveBalances(employeeId: string): Promise<LeaveBalance[]> {
  const data = await apiFetch<{ leaveBalances: LeaveBalance[] }>(`/api/leave-balances?employeeId=${employeeId}`);
  return data.leaveBalances;
}

// ============================================
// 작업장 API
// ============================================

const workplaceApi = createCrudApi<Workplace, WorkplaceInsert, WorkplaceUpdate>({
  basePath: "/api/workplaces",
  listKey: "workplaces",
  singularKey: "workplace",
});

export const getWorkplaces = workplaceApi.getAll;
export const createWorkplace = workplaceApi.create;
export const updateWorkplace = workplaceApi.update;
export const deleteWorkplace = workplaceApi.remove;
export const deleteWorkplaces = workplaceApi.bulkDelete;

// ============================================
// 출퇴근 기록 API
// ============================================

const attendanceLogApi = createCrudApi<AttendanceLog, AttendanceLogInsert, AttendanceLogUpdate>({
  basePath: "/api/attendance-logs",
  listKey: "attendanceLogs",
  singularKey: "attendanceLog",
});

export const getAttendanceLogs = attendanceLogApi.getAll;
export const createAttendanceLog = attendanceLogApi.create;
export const updateAttendanceLog = attendanceLogApi.update;
export const deleteAttendanceLog = attendanceLogApi.remove;
export const deleteAttendanceLogs = attendanceLogApi.bulkDelete;

// ============================================
// 연장근로 API
// ============================================

const overtimeRequestApi = createCrudApi<OvertimeRequest, OvertimeRequestInsert, OvertimeRequestUpdate>({
  basePath: "/api/overtime-requests",
  listKey: "overtimeRequests",
  singularKey: "overtimeRequest",
});

export const getOvertimeRequests = overtimeRequestApi.getAll;
export const createOvertimeRequest = overtimeRequestApi.create;
export const updateOvertimeRequest = overtimeRequestApi.update;
export const deleteOvertimeRequest = overtimeRequestApi.remove;
export const deleteOvertimeRequests = overtimeRequestApi.bulkDelete;

// ============================================
// KPI API (파라미터가 다양하여 개별 구현)
// ============================================

export async function getKpiSettings(params?: { category?: string; department_id?: string; employee_id?: string }): Promise<KpiSetting[]> {
  const sp = new URLSearchParams();
  if (params?.category) sp.set("category", params.category);
  if (params?.department_id) sp.set("department_id", params.department_id);
  if (params?.employee_id) sp.set("employee_id", params.employee_id);
  const data = await apiFetch<{ settings: KpiSetting[] }>(`/api/kpi-settings?${sp}`);
  return data.settings;
}

export async function createKpiSetting(setting: KpiSettingInsert): Promise<KpiSetting> {
  const data = await apiFetch<{ setting: KpiSetting }>("/api/kpi-settings", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(setting),
  });
  return data.setting;
}

export async function updateKpiSetting(id: string, updates: KpiSettingUpdate): Promise<KpiSetting> {
  const data = await apiFetch<{ setting: KpiSetting }>(`/api/kpi-settings/${id}`, {
    method: "PUT",
    headers: JSON_HEADERS,
    body: JSON.stringify(updates),
  });
  return data.setting;
}

export async function deleteKpiSetting(id: string): Promise<void> {
  await apiFetch(`/api/kpi-settings/${id}`, { method: "DELETE" });
}

export async function getKpiCompanyActuals(params?: { year?: number; setting_id?: string }): Promise<KpiCompanyActual[]> {
  const sp = new URLSearchParams();
  if (params?.year) sp.set("year", String(params.year));
  if (params?.setting_id) sp.set("setting_id", params.setting_id);
  const data = await apiFetch<{ actuals: KpiCompanyActual[] }>(`/api/kpi-company-actuals?${sp}`);
  return data.actuals;
}

export async function upsertKpiCompanyActuals(items: KpiCompanyActualUpsert[]): Promise<KpiCompanyActual[]> {
  const data = await apiFetch<{ actuals: KpiCompanyActual[] }>("/api/kpi-company-actuals", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(items),
  });
  return data.actuals;
}

export async function getKpiRecords(params?: { year?: number; employee_id?: string }): Promise<KpiRecord[]> {
  const sp = new URLSearchParams();
  if (params?.year) sp.set("year", String(params.year));
  if (params?.employee_id) sp.set("employee_id", params.employee_id);
  const data = await apiFetch<{ records: KpiRecord[] }>(`/api/kpi-records?${sp}`);
  return data.records;
}

export async function upsertKpiRecords(items: KpiRecordUpsert[]): Promise<KpiRecord[]> {
  const data = await apiFetch<{ records: KpiRecord[] }>("/api/kpi-records", {
    method: "POST",
    headers: JSON_HEADERS,
    body: JSON.stringify(items),
  });
  return data.records;
}
