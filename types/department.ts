export type Department = {
  id: string; // UUID
  name: string;
  manager_id: string | null;
  work_place_id: string;
  created_at?: string;
  updated_at?: string;
};

export type DepartmentInsert = Omit<Department, "id" | "created_at" | "updated_at">;
export type DepartmentUpdate = Partial<DepartmentInsert>;
