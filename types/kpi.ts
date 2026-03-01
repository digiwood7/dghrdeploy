export type KpiSetting = {
  id: string;
  category: "company" | "team" | "personal";
  department_id: string | null;
  employee_id: string | null;
  name: string;
  description: string | null;
  target_value: number | null;
  max_score: number | null;
  is_inverse: boolean;
  is_percentage: boolean;
  is_cumulative: boolean;
  sort_order: number;
  sub_category: string | null;
  monthly_targets: Record<string, number> | null;
  created_at: string;
};

export type KpiSettingInsert = Omit<KpiSetting, "id" | "created_at">;
export type KpiSettingUpdate = Partial<KpiSettingInsert>;

export type KpiCompanyActual = {
  id: string;
  setting_id: string;
  year: number;
  month: number;
  actual_value: number;
  updated_by: string | null;
  updated_at: string;
};

export type KpiCompanyActualUpsert = {
  setting_id: string;
  year: number;
  month: number;
  actual_value: number;
};

export type KpiRecord = {
  id: string;
  employee_id: string;
  setting_id: string;
  year: number;
  self_score: number | null;
  manager_score: number | null;
  evaluated_by: string | null;
  created_at: string;
  updated_at: string;
};

export type KpiRecordUpsert = {
  employee_id: string;
  setting_id: string;
  year: number;
  self_score?: number | null;
  manager_score?: number | null;
  evaluated_by?: string | null;
};
