export type TaskCategory = {
  id: string;
  department_id: string;
  kind: "type" | "status";
  label: string;
  color: string;
  sort_order: number;
  created_at: string;
  updated_at: string;
};

export type TaskCategoryInsert = {
  department_id: string;
  kind: "type" | "status";
  label: string;
  color?: string;
  sort_order?: number;
};

export type Task = {
  id: string;
  department_id: string;
  assigned_to: string;
  created_by: string;
  task_type: string;
  content: string;
  task_status: string;
  note: string;
  sort_order: number;
  completed_at: string | null;
  created_at: string;
  updated_at: string;
};

export type TaskInsert = {
  department_id: string;
  assigned_to: string;
  task_type?: string;
  content?: string;
  task_status?: string;
  note?: string;
  sort_order?: number;
};

export type TaskUpdate = {
  task_type?: string;
  content?: string;
  task_status?: string;
  note?: string;
  sort_order?: number;
  assigned_to?: string;
  completed_at?: string | null;
};

export type TaskWithEmployee = Task & {
  employee_name: string;
  employee_position: string;
};

export type MemberCard = {
  employee_id: string;
  employee_name: string;
  employee_position: string;
  sort_order: number;
  tasks: TaskWithEmployee[];
};

export type DepartmentSummary = {
  id: string;
  name: string;
};

export type ReorderItem = {
  id: string;
  sort_order: number;
  assigned_to?: string;
};
