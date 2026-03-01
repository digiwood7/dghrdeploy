export type AttendanceLog = {
  id: string; // UUID
  user_id: string;
  date: string;
  clock_in: string | null;
  clock_out: string | null;
  status: "정상" | "지각" | "결근" | "휴가";
  check_in_location_id: string | null;
  work_hours: number | null; // 실 근무시간 (시간 단위)
  overtime_hours: number | null; // 초과근무 시간 (시간 단위)
  created_at?: string;
  updated_at?: string;
};

export type AttendanceLogInsert = Omit<AttendanceLog, "id" | "created_at" | "updated_at">;
export type AttendanceLogUpdate = Partial<AttendanceLogInsert>;
