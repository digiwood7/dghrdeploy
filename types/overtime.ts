export type OvertimeRequest = {
  id: string; // UUID
  user_id: string;
  date: string; // 연장근로 날짜
  start_time: string; // 연장근로 시작 시간
  end_time: string; // 연장근로 종료 시간
  hours: number; // 연장근로 시간
  reason: string; // 연장근로 사유
  status: "승인요청" | "승인" | "반려";
  rejection_reason?: string | null; // 반려 사유
  created_at?: string;
  updated_at?: string;
};

export type OvertimeRequestInsert = Omit<OvertimeRequest, "id" | "created_at" | "updated_at">;
export type OvertimeRequestUpdate = Partial<OvertimeRequestInsert>;
