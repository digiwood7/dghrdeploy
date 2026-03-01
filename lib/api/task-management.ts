import type {
  TaskCategory,
  TaskCategoryInsert,
  TaskWithEmployee,
  Task,
  DepartmentSummary,
  ReorderItem,
} from "@/types/task-management";

async function apiFetch<T = unknown>(url: string, options?: RequestInit): Promise<T> {
  const res = await fetch(url, options);
  if (!res.ok) {
    const error = await res.json();
    throw new Error(error.error || "API 요청 실패");
  }
  return res.json() as Promise<T>;
}

const JSON_HEADERS = { "Content-Type": "application/json" } as const;

// 부서 목록
export async function getTaskDepartments(): Promise<DepartmentSummary[]> {
  const data = await apiFetch<{ departments: DepartmentSummary[] }>(
    "/api/task-management/departments"
  );
  return data.departments;
}

// 카테고리
export async function getCategories(departmentId: string): Promise<TaskCategory[]> {
  const data = await apiFetch<{ categories: TaskCategory[] }>(
    `/api/task-management/categories?department_id=${departmentId}`
  );
  return data.categories;
}

export async function createCategory(cat: TaskCategoryInsert): Promise<TaskCategory> {
  const data = await apiFetch<{ category: TaskCategory }>(
    "/api/task-management/categories",
    { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(cat) }
  );
  return data.category;
}

export async function updateCategory(
  id: string,
  updates: { label?: string; color?: string; sort_order?: number }
): Promise<TaskCategory> {
  const data = await apiFetch<{ category: TaskCategory }>(
    `/api/task-management/categories/${id}`,
    { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(updates) }
  );
  return data.category;
}

export async function deleteCategory(id: string): Promise<void> {
  await apiFetch(`/api/task-management/categories/${id}`, { method: "DELETE" });
}

// 업무
export async function getTasks(
  departmentId: string,
  completed?: boolean,
  dateRange?: { from: string; to: string }
): Promise<TaskWithEmployee[]> {
  const params = new URLSearchParams({ department_id: departmentId });
  if (completed) params.set("completed", "true");
  if (dateRange) {
    params.set("from", dateRange.from);
    params.set("to", dateRange.to);
  }
  const data = await apiFetch<{ tasks: TaskWithEmployee[] }>(
    `/api/task-management/tasks?${params}`
  );
  return data.tasks;
}

export async function createTask(taskData: {
  department_id: string;
  assigned_to: string;
  task_type?: string;
  content?: string;
  task_status?: string;
  note?: string;
  sort_order?: number;
}): Promise<Task> {
  const data = await apiFetch<{ task: Task }>(
    "/api/task-management/tasks",
    { method: "POST", headers: JSON_HEADERS, body: JSON.stringify(taskData) }
  );
  return data.task;
}

export async function updateTask(
  id: string,
  updates: Record<string, unknown>
): Promise<{ task: Task; requiresCompletion?: boolean }> {
  return apiFetch<{ task: Task; requiresCompletion?: boolean }>(
    `/api/task-management/tasks/${id}`,
    { method: "PUT", headers: JSON_HEADERS, body: JSON.stringify(updates) }
  );
}

export async function deleteTask(id: string): Promise<void> {
  await apiFetch(`/api/task-management/tasks/${id}`, { method: "DELETE" });
}

export async function reorderTasks(items: ReorderItem[]): Promise<void> {
  await apiFetch("/api/task-management/tasks/reorder", {
    method: "PUT",
    headers: JSON_HEADERS,
    body: JSON.stringify({ items }),
  });
}

// 멤버 순서
export async function getMemberOrder(
  departmentId: string
): Promise<{ employee_id: string; employee_name: string; employee_position: string; sort_order: number }[]> {
  const data = await apiFetch<{
    members: { employee_id: string; employee_name: string; employee_position: string; sort_order: number }[];
  }>(`/api/task-management/member-order?department_id=${departmentId}`);
  return data.members;
}

export async function updateMemberOrder(
  departmentId: string,
  employeeIds: string[]
): Promise<void> {
  await apiFetch("/api/task-management/member-order", {
    method: "PUT",
    headers: JSON_HEADERS,
    body: JSON.stringify({ department_id: departmentId, employee_ids: employeeIds }),
  });
}
