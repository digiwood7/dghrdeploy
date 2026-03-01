export type LeaveBalance = {
  id: string; // UUID
  employee_id: string;
  cycle_year: number; // 연차 기준일 기준 주기 연도 (1, 2, 3, ...)
  total_days: number;
  used_days: number;
  created_at?: string;
  updated_at?: string;
};

export type LeaveBalanceInsert = Omit<LeaveBalance, "id" | "created_at" | "updated_at">;
export type LeaveBalanceUpdate = Partial<LeaveBalanceInsert>;

export type LeaveRequest = {
  id: string; // UUID
  user_id: string;
  type: "연차" | "반차" | "병가";
  start_date: string;
  end_date: string;
  days_count: number; // 반차: 0.5, 연차/병가: 1
  reason: string;
  status: "승인요청" | "승인" | "반려";
  rejection_reason?: string | null; // 반려 사유
  created_at?: string;
  updated_at?: string;
};

export type LeaveRequestInsert = Omit<LeaveRequest, "id" | "created_at" | "updated_at">;
export type LeaveRequestUpdate = Partial<LeaveRequestInsert>;
