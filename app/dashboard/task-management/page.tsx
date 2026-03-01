"use client";

import { useState, useEffect, useCallback, useRef } from "react";
import { createPortal } from "react-dom";
import {
  DndContext,
  closestCenter,
  PointerSensor,
  KeyboardSensor,
  useSensor,
  useSensors,
  DragEndEvent,
  DragStartEvent,
  DragOverlay,
} from "@dnd-kit/core";
import {
  SortableContext,
  useSortable,
  verticalListSortingStrategy,
  sortableKeyboardCoordinates,
  arrayMove,
} from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { restrictToVerticalAxis, restrictToWindowEdges } from "@dnd-kit/modifiers";
import {
  Plus,
  Settings,
  GripVertical,
  Trash2,
  Loader2,
  Calendar,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import {
  getTaskDepartments,
  getCategories,
  createCategory,
  updateCategory,
  deleteCategory,
  getTasks,
  createTask,
  updateTask,
  deleteTask,
  reorderTasks,
  getMemberOrder,
  updateMemberOrder,
} from "@/lib/api/task-management";
import type {
  TaskCategory,
  TaskWithEmployee,
  DepartmentSummary,
  MemberCard,
} from "@/types/task-management";

// ============================================
// 타입 & 유틸리티
// ============================================

type UserInfo = {
  id: string;
  name: string;
  role: "user" | "manager" | "super_admin";
  department_id: string;
};

type Tab = "active" | "completed";

function canManage(user: UserInfo | null): boolean {
  return user?.role === "manager" || user?.role === "super_admin";
}

function canEditTask(user: UserInfo | null, assignedTo: string): boolean {
  if (!user) return false;
  if (user.role === "super_admin" || user.role === "manager") return true;
  return user.id === assignedTo;
}

function formatDate(dateStr: string): string {
  const d = new Date(dateStr);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function todayString(): string {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  const weekdays = ["일", "월", "화", "수", "목", "금", "토"];
  const w = weekdays[now.getDay()];
  return `${y}. ${m}. ${d}. (${w})`;
}

// 구분(type) 색상 매핑
const TYPE_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  주간: { bg: "bg-blue-100", text: "text-blue-700", border: "border-blue-200" },
  월간: { bg: "bg-amber-100", text: "text-amber-700", border: "border-amber-200" },
  루틴: { bg: "bg-violet-100", text: "text-violet-700", border: "border-violet-200" },
};
const DEFAULT_TYPE_COLOR = { bg: "bg-gray-100", text: "text-gray-700", border: "border-gray-200" };

// 상태(status) 색상 매핑
const STATUS_COLORS: Record<string, { bg: string; text: string; border: string }> = {
  대기: { bg: "bg-gray-100", text: "text-gray-600", border: "border-gray-200" },
  진행중: { bg: "bg-blue-100", text: "text-blue-700", border: "border-blue-200" },
  완료: { bg: "bg-green-100", text: "text-green-700", border: "border-green-200" },
  루틴: { bg: "bg-violet-100", text: "text-violet-700", border: "border-violet-200" },
};
const DEFAULT_STATUS_COLOR = { bg: "bg-gray-100", text: "text-gray-600", border: "border-gray-200" };

function getTypeColor(label: string) {
  return TYPE_COLORS[label] || DEFAULT_TYPE_COLOR;
}

function getStatusColor(label: string) {
  return STATUS_COLORS[label] || DEFAULT_STATUS_COLOR;
}

// 커스텀 배지 드롭다운 (Portal로 렌더링하여 overflow 잘림 방지)
function BadgeSelect({
  value,
  options,
  colorMap,
  disabled,
  onChange,
}: {
  value: string;
  options: { id: string; label: string }[];
  colorMap: (label: string) => { bg: string; text: string; border: string };
  defaultColor: { bg: string; text: string; border: string };
  disabled?: boolean;
  onChange: (value: string) => void;
}) {
  const [open, setOpen] = useState(false);
  const btnRef = useRef<HTMLButtonElement>(null);
  const dropRef = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState({ top: 0, left: 0 });
  const color = colorMap(value);

  useEffect(() => {
    if (!open) return;
    function handle(e: MouseEvent) {
      if (
        btnRef.current && !btnRef.current.contains(e.target as Node) &&
        dropRef.current && !dropRef.current.contains(e.target as Node)
      ) setOpen(false);
    }
    document.addEventListener("mousedown", handle);
    return () => document.removeEventListener("mousedown", handle);
  }, [open]);

  const handleOpen = () => {
    if (disabled) return;
    if (!open && btnRef.current) {
      const rect = btnRef.current.getBoundingClientRect();
      setPos({
        top: rect.bottom + 4,
        left: rect.left + rect.width / 2,
      });
    }
    setOpen(!open);
  };

  return (
    <>
      <button
        ref={btnRef}
        type="button"
        disabled={disabled}
        onClick={handleOpen}
        className={`rounded-full px-3 py-1 text-xs font-semibold border text-center
          ${disabled ? "cursor-default" : "cursor-pointer"}
          ${color.bg} ${color.text} ${color.border}`}
        style={{ minWidth: "64px" }}
      >
        {value}
      </button>
      {open && createPortal(
        <div
          ref={dropRef}
          className="fixed z-[9999] bg-white rounded-xl shadow-lg border border-gray-200 py-1 w-[64px]"
          style={{ top: pos.top, left: pos.left, transform: "translateX(-50%)" }}
        >
          {options.map((opt) => {
            const c = colorMap(opt.label);
            const isSelected = opt.label === value;
            return (
              <button
                key={opt.id}
                type="button"
                onClick={() => { onChange(opt.label); setOpen(false); }}
                className={`w-full px-3 py-1.5 text-xs font-semibold text-center transition
                  ${isSelected ? `${c.bg} ${c.text}` : `hover:bg-gray-200 ${c.text}`}`}
              >
                {opt.label}
              </button>
            );
          })}
        </div>,
        document.body
      )}
    </>
  );
}

// ============================================
// 메인 페이지
// ============================================

export default function TaskManagementPage() {
  const [user, setUser] = useState<UserInfo | null>(null);
  const [departments, setDepartments] = useState<DepartmentSummary[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");
  const [tab, setTab] = useState<Tab>("active");
  const [loading, setLoading] = useState(true);

  // 데이터
  const [categories, setCategories] = useState<TaskCategory[]>([]);
  const [memberCards, setMemberCards] = useState<MemberCard[]>([]);
  const [completedTasks, setCompletedTasks] = useState<TaskWithEmployee[]>([]);
  const [completedYear, setCompletedYear] = useState(() => new Date().getFullYear());

  // 모달
  const [showSettings, setShowSettings] = useState(false);
  const [completionTask, setCompletionTask] = useState<{ id: string; content: string } | null>(null);

  // DnD
  const [dragType, setDragType] = useState<"member" | "task" | null>(null);
  const [activeId, setActiveId] = useState<string | null>(null);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates })
  );

  // 초기화: 사용자 정보 + 부서 목록
  useEffect(() => {
    async function init() {
      try {
        const [userRes, depts] = await Promise.all([
          fetch("/api/current-user").then((r) => r.json()),
          getTaskDepartments(),
        ]);

        const userInfo: UserInfo = {
          id: userRes.id,
          name: userRes.name,
          role: userRes.role,
          department_id: userRes.department_id,
        };
        setUser(userInfo);
        setDepartments(depts);

        if (depts.length > 0) {
          const myDept = depts.find((d) => d.id === userInfo.department_id);
          setSelectedDeptId(myDept?.id || depts[0].id);
        }
      } catch (error) {
        console.error("초기화 실패:", error);
      } finally {
        setLoading(false);
      }
    }
    init();
  }, []);

  // 부서 변경 시 데이터 로드
  const loadData = useCallback(async () => {
    if (!selectedDeptId) return;
    try {
      const [cats, members, activeTasks] = await Promise.all([
        getCategories(selectedDeptId),
        getMemberOrder(selectedDeptId),
        getTasks(selectedDeptId),
      ]);

      setCategories(cats);

      const taskMap = new Map<string, TaskWithEmployee[]>();
      activeTasks.forEach((t) => {
        const list = taskMap.get(t.assigned_to) || [];
        list.push(t);
        taskMap.set(t.assigned_to, list);
      });

      const cards: MemberCard[] = members.map((m) => ({
        ...m,
        tasks: (taskMap.get(m.employee_id) || []).sort(
          (a, b) => a.sort_order - b.sort_order
        ),
      }));

      setMemberCards(cards);
    } catch (error) {
      console.error("데이터 로드 실패:", error);
    }
  }, [selectedDeptId]);

  const loadCompletedTasks = useCallback(async () => {
    if (!selectedDeptId) return;
    try {
      const dateRange = {
        from: `${completedYear}-01-01T00:00:00`,
        to: `${completedYear}-12-31T23:59:59`,
      };
      const tasks = await getTasks(selectedDeptId, true, dateRange);
      setCompletedTasks(tasks);
    } catch (error) {
      console.error("완료 업무 로드 실패:", error);
    }
  }, [selectedDeptId, completedYear]);

  useEffect(() => {
    if (tab === "active") {
      loadData();
    } else {
      loadData();
      loadCompletedTasks();
    }
  }, [selectedDeptId, tab, loadData, loadCompletedTasks]);

  // 업무 추가 - 낙관적 업데이트
  const handleAddTask = async (assignedTo: string) => {
    if (!selectedDeptId || !user) return;

    const maxOrder = memberCards
      .find((m) => m.employee_id === assignedTo)
      ?.tasks.reduce((max, t) => Math.max(max, t.sort_order), -1) ?? -1;

    const tempId = `temp-${Date.now()}`;
    const member = memberCards.find((m) => m.employee_id === assignedTo);
    const tempTask: TaskWithEmployee = {
      id: tempId,
      department_id: selectedDeptId,
      assigned_to: assignedTo,
      created_by: user.id,
      task_type: "주간",
      content: "",
      task_status: "대기",
      note: "",
      sort_order: maxOrder + 1,
      completed_at: null,
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      employee_name: member?.employee_name || "",
      employee_position: member?.employee_position || "",
    };

    // 로컬 즉시 반영
    setMemberCards((cards) =>
      cards.map((card) =>
        card.employee_id === assignedTo
          ? { ...card, tasks: [...card.tasks, tempTask] }
          : card
      )
    );

    try {
      await createTask({
        department_id: selectedDeptId,
        assigned_to: assignedTo,
        sort_order: maxOrder + 1,
      });
      // 실제 ID로 교체하기 위해 서버 데이터 로드
      await loadData();
    } catch (error) {
      // 실패 시 임시 행 제거
      setMemberCards((cards) =>
        cards.map((card) =>
          card.employee_id === assignedTo
            ? { ...card, tasks: card.tasks.filter((t) => t.id !== tempId) }
            : card
        )
      );
      alert(error instanceof Error ? error.message : "업무 추가 실패");
    }
  };

  // 업무 수정 (인라인) - 낙관적 업데이트
  const handleUpdateTask = async (
    taskId: string,
    field: string,
    value: string
  ) => {
    // 로컬 즉시 반영
    const prevCards = memberCards;
    setMemberCards((cards) =>
      cards.map((card) => ({
        ...card,
        tasks: card.tasks.map((t) =>
          t.id === taskId ? { ...t, [field]: value } : t
        ),
      }))
    );

    try {
      const result = await updateTask(taskId, { [field]: value });
      if (result.requiresCompletion) {
        // 완료 확인 모달 - 로컬 상태 원복 (확인 전까지)
        setMemberCards(prevCards);
        const task = prevCards
          .flatMap((m) => m.tasks)
          .find((t) => t.id === taskId);
        setCompletionTask({
          id: taskId,
          content: task?.content || "",
        });
      }
    } catch (error) {
      // 실패 시 원복
      setMemberCards(prevCards);
      alert(error instanceof Error ? error.message : "업무 수정 실패");
    }
  };

  // 완료 확인
  const handleConfirmCompletion = async () => {
    if (!completionTask) return;
    try {
      await updateTask(completionTask.id, {
        task_status: "완료",
        confirm_completion: true,
      });
      setCompletionTask(null);
      await loadData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "완료 처리 실패");
    }
  };

  const handleCancelCompletion = async () => {
    if (!completionTask) return;
    try {
      await updateTask(completionTask.id, { task_status: "진행중" });
    } catch {
      // 무시
    }
    setCompletionTask(null);
    await loadData();
  };

  // 업무 삭제
  const handleDeleteTask = async (taskId: string) => {
    try {
      await deleteTask(taskId);
      await loadData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "업무 삭제 실패");
    }
  };

  // ============================================
  // DnD 핸들러
  // ============================================

  const handleDragStart = (event: DragStartEvent) => {
    const id = String(event.active.id);
    if (id.startsWith("member-")) {
      setDragType("member");
    } else {
      setDragType("task");
    }
    setActiveId(id);
  };

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    setDragType(null);
    setActiveId(null);

    if (!over || active.id === over.id) return;

    const activeStr = String(active.id);
    const overStr = String(over.id);

    // 멤버 카드 드래그
    if (activeStr.startsWith("member-") && overStr.startsWith("member-")) {
      const oldIndex = memberCards.findIndex(
        (m) => `member-${m.employee_id}` === activeStr
      );
      const newIndex = memberCards.findIndex(
        (m) => `member-${m.employee_id}` === overStr
      );
      if (oldIndex === -1 || newIndex === -1) return;

      const newCards = arrayMove(memberCards, oldIndex, newIndex);
      setMemberCards(newCards);

      try {
        await updateMemberOrder(
          selectedDeptId,
          newCards.map((m) => m.employee_id)
        );
      } catch {
        await loadData();
      }
      return;
    }

    // 업무 드래그 (같은 멤버 내에서만 순서 변경)
    if (!activeStr.startsWith("member-") && !overStr.startsWith("member-")) {
      let cardIdx = -1;
      let oldTaskIdx = -1;
      let newTaskIdx = -1;

      for (let ci = 0; ci < memberCards.length; ci++) {
        const tasks = memberCards[ci].tasks;
        const aIdx = tasks.findIndex((t) => t.id === activeStr);
        const oIdx = tasks.findIndex((t) => t.id === overStr);
        if (aIdx !== -1 && oIdx !== -1) {
          cardIdx = ci;
          oldTaskIdx = aIdx;
          newTaskIdx = oIdx;
          break;
        }
      }

      if (cardIdx === -1) return;

      const newCards = [...memberCards];
      const newTasks = arrayMove(
        newCards[cardIdx].tasks,
        oldTaskIdx,
        newTaskIdx
      );
      newCards[cardIdx] = { ...newCards[cardIdx], tasks: newTasks };
      setMemberCards(newCards);

      try {
        await reorderTasks(
          newTasks.map((t, i) => ({ id: t.id, sort_order: i }))
        );
      } catch {
        await loadData();
      }
    }
  };

  // ============================================
  // 렌더링
  // ============================================

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <Loader2 className="w-8 h-8 animate-spin text-gray-400" />
      </div>
    );
  }

  const typeCategories = categories.filter((c) => c.kind === "type");
  const statusCategories = categories.filter((c) => c.kind === "status");

  return (
    <div className="p-4 md:p-6 pt-16 md:pt-6 max-w-7xl mx-auto">
      {/* super_admin: 부서 탭 */}
      {user?.role === "super_admin" && departments.length > 1 && (
        <div className="flex gap-2 mb-4 overflow-x-auto pb-2">
          {departments.map((dept) => (
            <button
              key={dept.id}
              onClick={() => setSelectedDeptId(dept.id)}
              className={`px-4 py-2 rounded-lg text-sm font-medium whitespace-nowrap transition ${
                selectedDeptId === dept.id
                  ? "bg-blue-600 text-white"
                  : "bg-white text-gray-600 hover:bg-gray-100 border"
              }`}
            >
              {dept.name}
            </button>
          ))}
        </div>
      )}

      {/* 상단 바 */}
      <div className="flex flex-wrap items-center justify-between gap-3 mb-6">
        <div>
          <h1 className="text-xl md:text-2xl font-bold text-gray-800 flex items-center gap-2">
            업무관리
            <a
              href="/manual/task-management-manual.html"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[10px] font-medium text-emerald-700 bg-emerald-50 border border-emerald-200 rounded-full px-2 py-0.5 hover:bg-emerald-100 transition-colors cursor-pointer no-underline"
            >
              매뉴얼
            </a>
          </h1>
          <p className="text-sm text-gray-500 mt-1">{todayString()}</p>
        </div>
        <div className="flex items-center gap-2">
          <div className="flex bg-gray-100 rounded-lg p-1">
            <button
              onClick={() => setTab("active")}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition ${
                tab === "active"
                  ? "bg-white text-gray-800 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              진행업무
            </button>
            <button
              onClick={() => setTab("completed")}
              className={`px-3 py-1.5 text-sm font-medium rounded-md transition ${
                tab === "completed"
                  ? "bg-white text-gray-800 shadow-sm"
                  : "text-gray-500 hover:text-gray-700"
              }`}
            >
              완료업무
            </button>
          </div>
          {canManage(user) && (
            <button
              onClick={() => setShowSettings(true)}
              className="p-2 text-gray-500 hover:bg-gray-100 rounded-lg transition"
              title="카테고리 설정"
            >
              <Settings size={20} />
            </button>
          )}
        </div>
      </div>

      {/* 진행업무 탭 */}
      {tab === "active" && (
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          modifiers={[restrictToVerticalAxis, restrictToWindowEdges]}
          onDragStart={handleDragStart}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={memberCards.map((m) => `member-${m.employee_id}`)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-5">
              {memberCards.length === 0 ? (
                <div className="text-center py-16 text-gray-400">
                  해당 부서에 활성 직원이 없습니다.
                </div>
              ) : (
                memberCards.map((card) => (
                  <MemberCardComponent
                    key={card.employee_id}
                    card={card}
                    user={user}
                    typeCategories={typeCategories}
                    statusCategories={statusCategories}
                    onAddTask={() => handleAddTask(card.employee_id)}
                    onUpdateTask={handleUpdateTask}
                    onDeleteTask={handleDeleteTask}
                    isDragging={
                      dragType === "member" &&
                      activeId === `member-${card.employee_id}`
                    }
                  />
                ))
              )}
            </div>
          </SortableContext>
          <DragOverlay dropAnimation={{
            duration: 200,
            easing: "cubic-bezier(0.18, 0.67, 0.6, 1.22)",
          }}>
            {activeId && dragType === "member" ? (() => {
              const card = memberCards.find(m => `member-${m.employee_id}` === activeId);
              return card ? (
                <div className="bg-white rounded-2xl shadow-xl border-2 border-indigo-300 opacity-95 cursor-grabbing">
                  <div className="flex items-center gap-2.5 px-5 py-4">
                    <GripVertical size={16} className="text-indigo-400" />
                    <div className="w-1 h-5 rounded-full bg-indigo-500" />
                    <span className="font-bold text-gray-900 text-[15px]">{card.employee_name}</span>
                    {card.employee_position && (
                      <span className="text-sm text-gray-500 font-medium">{card.employee_position}</span>
                    )}
                    <span className="text-sm text-gray-400 ml-1">{card.tasks.length}건</span>
                  </div>
                </div>
              ) : null;
            })() : activeId && dragType === "task" ? (() => {
              let draggedTask: TaskWithEmployee | null = null;
              for (const card of memberCards) {
                const found = card.tasks.find(t => t.id === activeId);
                if (found) { draggedTask = found; break; }
              }
              return draggedTask ? (
                <div className="bg-white border-2 border-blue-300 rounded-lg px-3 py-2.5 text-sm shadow-xl flex items-center gap-2 opacity-90">
                  <GripVertical size={14} className="text-blue-400" />
                  <span className={`rounded-full px-2 py-0.5 text-xs font-semibold ${getTypeColor(draggedTask.task_type).bg} ${getTypeColor(draggedTask.task_type).text}`}>
                    {draggedTask.task_type}
                  </span>
                  <span className="text-gray-800 truncate max-w-[200px]">
                    {draggedTask.content || "(내용 없음)"}
                  </span>
                </div>
              ) : null;
            })() : null}
          </DragOverlay>
        </DndContext>
      )}

      {/* 완료업무 탭 */}
      {tab === "completed" && (
        <CompletedTaskList
          tasks={completedTasks}
          year={completedYear}
          onYearChange={setCompletedYear}
          memberCards={memberCards}
        />
      )}

      {/* 완료 확인 모달 */}
      {completionTask && (
        <Modal onClose={handleCancelCompletion}>
          <div className="text-center">
            <div className="w-12 h-12 bg-green-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <Calendar size={22} className="text-green-600" />
            </div>
            <h3 className="text-base font-bold text-gray-800 mb-1">
              업무 완료 처리
            </h3>
            <p className="text-sm text-gray-500 mb-1">
              &quot;{completionTask.content || "(내용 없음)"}&quot;
            </p>
            <p className="text-sm text-gray-500 mb-4">
              완료 업무 탭으로 옮기겠습니까?
            </p>
            <div className="flex gap-3">
              <button
                onClick={handleCancelCompletion}
                className="flex-1 px-4 py-2 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
              >
                취소
              </button>
              <button
                onClick={handleConfirmCompletion}
                className="flex-1 px-4 py-2 text-sm bg-green-600 text-white rounded-lg hover:bg-green-700 transition"
              >
                완료 처리
              </button>
            </div>
          </div>
        </Modal>
      )}

      {/* 카테고리 설정 모달 */}
      {showSettings && (
        <CategorySettingsModal
          departmentId={selectedDeptId}
          categories={categories}
          onClose={() => setShowSettings(false)}
          onSave={async () => {
            setShowSettings(false);
            const cats = await getCategories(selectedDeptId);
            setCategories(cats);
          }}
        />
      )}
    </div>
  );
}

// ============================================
// MemberCard 컴포넌트
// ============================================

function MemberCardComponent({
  card,
  user,
  typeCategories,
  statusCategories,
  onAddTask,
  onUpdateTask,
  onDeleteTask,
  isDragging,
}: {
  card: MemberCard;
  user: UserInfo | null;
  typeCategories: TaskCategory[];
  statusCategories: TaskCategory[];
  onAddTask: () => void;
  onUpdateTask: (taskId: string, field: string, value: string) => void;
  onDeleteTask: (taskId: string) => void;
  isDragging: boolean;
}) {
  const isManager = canManage(user);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging: isSortableDragging,
  } = useSortable({
    id: `member-${card.employee_id}`,
    disabled: !isManager,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition || "transform 200ms ease",
    opacity: isSortableDragging ? 0.4 : 1,
    zIndex: isSortableDragging ? 0 : "auto",
  };

  return (
    <div ref={setNodeRef} style={style} className={`bg-white rounded-2xl shadow-sm border border-gray-200 ${isSortableDragging ? "ring-2 ring-blue-200 ring-dashed" : ""}`}>
      {/* 카드 헤더 */}
      <div className="flex items-center justify-between px-5 py-2.5">
        <div className="flex items-center gap-2.5">
          {isManager && (
            <div
              {...attributes}
              {...listeners}
              className="cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-500"
            >
              <GripVertical size={16} />
            </div>
          )}
          <div className="w-1 h-5 rounded-full bg-indigo-500" />
          <span className="font-bold text-gray-900 text-[15px]">
            {card.employee_name}
          </span>
          {card.employee_position && (
            <span className="text-sm text-gray-500 font-medium">
              {card.employee_position}
            </span>
          )}
          <span className="text-sm text-gray-400 ml-1">
            {card.tasks.length}건
          </span>
        </div>
      </div>

      {/* 가로 스크롤 영역 */}
      <div className="overflow-x-auto">
        <div className="min-w-[600px]">
          {/* 컬럼 헤더 */}
          <div className="flex items-center px-5 py-1.5 border-t border-b border-gray-100 text-xs font-semibold text-gray-600 tracking-wide">
            <div className="w-[20px] flex-shrink-0" />
            <div className="w-[90px] flex-shrink-0 text-center">구분</div>
            <div className="flex-1 min-w-0 text-center">업무 내용</div>
            <div className="w-[90px] flex-shrink-0 text-center">상태</div>
            <div className="w-[140px] md:w-[200px] flex-shrink-0 text-center">특이사항</div>
            <div className="w-[28px] flex-shrink-0" />
          </div>

          {/* 업무 목록 */}
          <SortableContext
            items={card.tasks.map((t) => t.id)}
            strategy={verticalListSortingStrategy}
          >
            <div>
              {card.tasks.length === 0 ? (
                <div className="px-5 py-8 text-center text-sm text-gray-400">
                  등록된 업무가 없습니다.
                </div>
          ) : (
            card.tasks.map((task) => (
              <TaskRow
                key={task.id}
                task={task}
                user={user}
                typeCategories={typeCategories}
                statusCategories={statusCategories}
                onUpdate={onUpdateTask}
                onDelete={onDeleteTask}
              />
            ))
          )}
        </div>
      </SortableContext>
        </div>
      </div>

      {/* 하단 추가 버튼 */}
      {(isManager || user?.id === card.employee_id) && (
        <div className="border-t border-gray-100">
          <button
            onClick={onAddTask}
            className="w-full py-1.5 text-sm text-indigo-500 hover:text-indigo-700 hover:bg-indigo-50/50 transition font-medium flex items-center justify-center gap-1"
          >
            <Plus size={15} />
            {card.employee_name} {card.employee_position} 업무 추가
          </button>
        </div>
      )}
    </div>
  );
}

// ============================================
// TaskRow 컴포넌트 (인라인 편집)
// ============================================

function TaskRow({
  task,
  user,
  typeCategories,
  statusCategories,
  onUpdate,
  onDelete,
}: {
  task: TaskWithEmployee;
  user: UserInfo | null;
  typeCategories: TaskCategory[];
  statusCategories: TaskCategory[];
  onUpdate: (taskId: string, field: string, value: string) => void;
  onDelete: (taskId: string) => void;
}) {
  const editable = canEditTask(user, task.assigned_to);
  const contentRef = useRef<HTMLDivElement>(null);
  const noteRef = useRef<HTMLDivElement>(null);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({
    id: task.id,
    disabled: !editable,
  });

  const style: React.CSSProperties = {
    transform: CSS.Transform.toString(transform),
    transition: transition || "transform 200ms ease",
    opacity: isDragging ? 0.3 : 1,
    position: "relative" as const,
    zIndex: isDragging ? 1 : "auto",
  };

  const handleBlur = (field: string, ref: React.RefObject<HTMLDivElement | null>) => {
    if (!ref.current) return;
    const value = ref.current.innerText.trim();
    if (field === "content" && value !== task.content) {
      onUpdate(task.id, "content", value);
    } else if (field === "note" && value !== task.note) {
      onUpdate(task.id, "note", value);
    }
  };

  const typeColor = getTypeColor(task.task_type);
  const statusColor = getStatusColor(task.task_status);

  return (
    <>
      <div
        ref={setNodeRef}
        style={style}
        className={`flex items-center border-b border-gray-50 last:border-b-0 text-sm group/row ${
          isDragging ? "bg-blue-50/50" : "hover:bg-gray-100"
        }`}
      >
        {/* 왼쪽 액센트 바 */}
        <div className={`w-[3px] self-stretch flex-shrink-0 rounded-r ${typeColor.bg.replace('bg-', 'bg-').replace('-100', '-400')}`}
          style={{ backgroundColor: task.task_type === '주간' ? '#818cf8' : task.task_type === '월간' ? '#fbbf24' : task.task_type === '루틴' ? '#a78bfa' : '#94a3b8' }}
        />

        <div className="flex items-center gap-2 flex-1 min-w-0 px-4 py-2">
          {/* 드래그 핸들 */}
          {editable ? (
            <div
              {...attributes}
              {...listeners}
              className="cursor-grab active:cursor-grabbing text-gray-300 hover:text-gray-500 flex-shrink-0"
            >
              <GripVertical size={14} />
            </div>
          ) : (
            <div className="w-[14px] flex-shrink-0" />
          )}

          {/* 구분 - 커스텀 배지 드롭다운 */}
          <div className="w-[90px] flex-shrink-0 flex justify-center">
            <BadgeSelect
              value={task.task_type}
              options={typeCategories.map(c => ({ id: c.id, label: c.label }))}
              colorMap={getTypeColor}
              defaultColor={DEFAULT_TYPE_COLOR}
              disabled={!editable}
              onChange={(v) => onUpdate(task.id, "task_type", v)}
            />
          </div>

          {/* 업무 내용 */}
          <div
            ref={contentRef}
            contentEditable={editable}
            suppressContentEditableWarning
            onBlur={() => handleBlur("content", contentRef)}
            className={`flex-1 min-w-0 px-3 py-1 rounded-md text-sm leading-relaxed ${
              editable
                ? "hover:bg-white focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-300"
                : ""
            } ${task.content ? "text-gray-800" : "text-gray-400"}`}
          >
            {task.content || (editable ? "업무 내용 입력..." : "")}
          </div>

          {/* 상태 - 커스텀 배지 드롭다운 */}
          <div className="w-[90px] flex-shrink-0 flex justify-center">
            <BadgeSelect
              value={task.task_status}
              options={statusCategories.map(c => ({ id: c.id, label: c.label }))}
              colorMap={getStatusColor}
              defaultColor={DEFAULT_STATUS_COLOR}
              disabled={!editable}
              onChange={(v) => onUpdate(task.id, "task_status", v)}
            />
          </div>

          {/* 특이사항 */}
          <div
            ref={noteRef}
            contentEditable={editable}
            suppressContentEditableWarning
            onBlur={() => handleBlur("note", noteRef)}
            className={`w-[140px] md:w-[200px] flex-shrink-0 truncate px-3 py-1 rounded-md text-xs ${
              editable
                ? "hover:bg-white focus:bg-white focus:outline-none focus:ring-1 focus:ring-indigo-300"
                : ""
            } ${task.note ? "text-gray-800" : "text-gray-400"}`}
          >
            {task.note || (editable ? "특이사항..." : "")}
          </div>

          {/* 삭제 버튼 */}
          {editable ? (
            <button
              onClick={() => setShowDeleteConfirm(true)}
              className="text-red-400 hover:text-red-600 transition flex-shrink-0"
            >
              <Trash2 size={14} />
            </button>
          ) : (
            <div className="w-[14px] flex-shrink-0" />
          )}
        </div>
      </div>

      {/* 삭제 확인 모달 */}
      {showDeleteConfirm && (
        <Modal onClose={() => setShowDeleteConfirm(false)}>
          <div className="text-center">
            <div className="w-12 h-12 bg-red-100 rounded-full flex items-center justify-center mx-auto mb-3">
              <Trash2 size={22} className="text-red-600" />
            </div>
            <h3 className="text-base font-bold text-gray-800 mb-1">
              업무 삭제
            </h3>
            <p className="text-sm text-gray-500 mb-4">
              이 업무를 삭제하시겠습니까?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 px-4 py-2 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
              >
                취소
              </button>
              <button
                onClick={() => {
                  setShowDeleteConfirm(false);
                  onDelete(task.id);
                }}
                className="flex-1 px-4 py-2 text-sm bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
              >
                삭제
              </button>
            </div>
          </div>
        </Modal>
      )}
    </>
  );
}

// ============================================
// 완료업무 리스트
// ============================================

function CompletedTaskList({
  tasks,
  year,
  onYearChange,
  memberCards,
}: {
  tasks: TaskWithEmployee[];
  year: number;
  onYearChange: (y: number) => void;
  memberCards: MemberCard[];
}) {
  // 팀원별 그룹핑
  const groupedByMember = new Map<string, { name: string; position: string; tasks: TaskWithEmployee[] }>();
  // memberCards 순서 기준으로 초기화
  memberCards.forEach((mc) => {
    groupedByMember.set(mc.employee_id, {
      name: mc.employee_name,
      position: mc.employee_position,
      tasks: [],
    });
  });
  tasks.forEach((t) => {
    const existing = groupedByMember.get(t.assigned_to);
    if (existing) {
      existing.tasks.push(t);
    } else {
      groupedByMember.set(t.assigned_to, {
        name: t.employee_name,
        position: t.employee_position,
        tasks: [t],
      });
    }
  });

  return (
    <div>
      {/* 년도 필터 */}
      <div className="flex items-center gap-3 mb-4">
        <button
          onClick={() => onYearChange(year - 1)}
          className="p-1 hover:bg-gray-100 rounded transition"
        >
          <ChevronLeft size={20} className="text-gray-600" />
        </button>
        <span className="text-sm font-medium text-gray-700 min-w-[80px] text-center">
          {year}년
        </span>
        <button
          onClick={() => onYearChange(year + 1)}
          className="p-1 hover:bg-gray-100 rounded transition"
        >
          <ChevronRight size={20} className="text-gray-600" />
        </button>
      </div>

      {tasks.length === 0 ? (
        <div className="text-center py-16 text-gray-400">
          해당 기간에 완료된 업무가 없습니다.
        </div>
      ) : (
        <div className="space-y-5">
          {Array.from(groupedByMember.entries())
            .filter(([, v]) => v.tasks.length > 0)
            .map(([empId, member]) => (
              <div key={empId} className="bg-white rounded-2xl shadow-sm border border-gray-200">
                {/* 카드 헤더 */}
                <div className="flex items-center px-5 py-2.5">
                  <div className="flex items-center gap-2.5">
                    <div className="w-1 h-5 rounded-full bg-green-500" />
                    <span className="font-bold text-gray-900 text-[15px]">
                      {member.name}
                    </span>
                    <span className="text-sm text-gray-500 font-medium">
                      {member.position}
                    </span>
                    <span className="text-sm text-gray-400 ml-1">
                      {member.tasks.length}건
                    </span>
                  </div>
                </div>

                {/* 가로 스크롤 영역 */}
                <div className="overflow-x-auto">
                  <div className="min-w-[600px]">
                    {/* 컬럼 헤더 */}
                    <div className="flex items-center px-5 py-1.5 border-t border-b border-gray-100 text-xs font-semibold text-gray-600 tracking-wide">
                      <div className="w-[90px] flex-shrink-0 text-center">구분</div>
                      <div className="flex-1 min-w-0 text-center">업무 내용</div>
                      <div className="w-[90px] flex-shrink-0 text-center">상태</div>
                      <div className="w-[140px] md:w-[200px] flex-shrink-0 text-center">특이사항</div>
                      <div className="w-[90px] flex-shrink-0 text-center">완료일</div>
                    </div>

                    {/* 업무 목록 */}
                    <div>
                      {member.tasks.map((task) => {
                        const typeColor = getTypeColor(task.task_type);
                        return (
                          <div
                            key={task.id}
                            className="flex items-center border-b border-gray-50 last:border-b-0 text-sm hover:bg-gray-100"
                          >
                            <div
                              className="w-[3px] self-stretch flex-shrink-0 rounded-r"
                              style={{ backgroundColor: '#22c55e' }}
                            />
                            <div className="flex items-center gap-2 flex-1 min-w-0 px-4 py-2">
                              <div className="w-[90px] flex-shrink-0 flex justify-center">
                                <span className={`rounded-full px-3 py-1 text-xs font-semibold border ${typeColor.bg} ${typeColor.text} ${typeColor.border}`}
                                  style={{ minWidth: "64px", textAlign: "center", display: "inline-block" }}
                                >
                                  {task.task_type}
                                </span>
                              </div>
                              <div className="flex-1 min-w-0 px-3 py-1 text-sm text-gray-800 truncate">
                                {task.content || "(내용 없음)"}
                              </div>
                              <div className="w-[90px] flex-shrink-0 flex justify-center">
                                <span className="rounded-full px-3 py-1 text-xs font-semibold bg-green-100 text-green-700 border border-green-200"
                                  style={{ minWidth: "64px", textAlign: "center", display: "inline-block" }}
                                >
                                  완료
                                </span>
                              </div>
                              <div className="w-[140px] md:w-[200px] flex-shrink-0 truncate px-3 text-xs text-gray-800">
                                {task.note || ""}
                              </div>
                              <div className="w-[90px] flex-shrink-0 text-center text-xs text-gray-400">
                                {task.completed_at ? formatDate(task.completed_at) : ""}
                              </div>
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                </div>
              </div>
            ))}
        </div>
      )}
    </div>
  );
}

// ============================================
// 카테고리 설정 모달 (DnD 순서 변경 포함)
// ============================================

function CategorySettingsModal({
  departmentId,
  categories,
  onClose,
  onSave,
}: {
  departmentId: string;
  categories: TaskCategory[];
  onClose: () => void;
  onSave: () => void;
}) {
  const [activeTab, setActiveTab] = useState<"type" | "status">("type");
  const [items, setItems] = useState<TaskCategory[]>(categories);
  const [newLabel, setNewLabel] = useState("");
  const [saving, setSaving] = useState(false);

  const sensors = useSensors(
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } })
  );

  const filtered = items
    .filter((c) => c.kind === activeTab)
    .sort((a, b) => a.sort_order - b.sort_order);

  const handleDragEnd = async (event: DragEndEvent) => {
    const { active, over } = event;
    if (!over || active.id === over.id) return;

    const oldIndex = filtered.findIndex((c) => c.id === active.id);
    const newIndex = filtered.findIndex((c) => c.id === over.id);
    if (oldIndex === -1 || newIndex === -1) return;

    const reordered = arrayMove(filtered, oldIndex, newIndex);

    // sort_order 업데이트 (로컬)
    const updatedItems = items.map((item) => {
      const idx = reordered.findIndex((r) => r.id === item.id);
      if (idx !== -1) {
        return { ...item, sort_order: idx };
      }
      return item;
    });
    setItems(updatedItems);

    // sort_order 업데이트 (서버)
    for (let i = 0; i < reordered.length; i++) {
      if (reordered[i].sort_order !== i) {
        try {
          await updateCategory(reordered[i].id, { sort_order: i });
        } catch {
          // 무시
        }
      }
    }
  };

  const handleAdd = async () => {
    if (!newLabel.trim()) return;
    setSaving(true);
    try {
      const cat = await createCategory({
        department_id: departmentId,
        kind: activeTab,
        label: newLabel.trim(),
        sort_order: filtered.length,
      });
      setItems([...items, cat]);
      setNewLabel("");
    } catch (error) {
      alert(error instanceof Error ? error.message : "추가 실패");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdate = async (id: string, label: string) => {
    try {
      const updated = await updateCategory(id, { label });
      setItems(items.map((c) => (c.id === id ? updated : c)));
    } catch (error) {
      alert(error instanceof Error ? error.message : "수정 실패");
    }
  };

  const handleDelete = async (id: string) => {
    try {
      await deleteCategory(id);
      setItems(items.filter((c) => c.id !== id));
    } catch (error) {
      alert(error instanceof Error ? error.message : "삭제 실패");
    }
  };

  return (
    <Modal onClose={onClose} wide>
      <div>
        <h3 className="text-lg font-bold text-gray-800 mb-4">
          카테고리 설정
        </h3>

        {/* 탭 */}
        <div className="flex gap-2 mb-4">
          <button
            onClick={() => setActiveTab("type")}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition ${
              activeTab === "type"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            구분 (업무 유형)
          </button>
          <button
            onClick={() => setActiveTab("status")}
            className={`px-3 py-1.5 text-sm font-medium rounded-lg transition ${
              activeTab === "status"
                ? "bg-blue-600 text-white"
                : "bg-gray-100 text-gray-600 hover:bg-gray-200"
            }`}
          >
            상태
          </button>
        </div>

        {/* DnD 정렬 가능한 목록 */}
        <DndContext
          sensors={sensors}
          collisionDetection={closestCenter}
          onDragEnd={handleDragEnd}
        >
          <SortableContext
            items={filtered.map((c) => c.id)}
            strategy={verticalListSortingStrategy}
          >
            <div className="space-y-2 mb-4 max-h-[300px] overflow-y-auto">
              {filtered.map((cat) => (
                <SortableCategoryRow
                  key={cat.id}
                  category={cat}
                  onUpdate={handleUpdate}
                  onDelete={handleDelete}
                />
              ))}
            </div>
          </SortableContext>
        </DndContext>

        {/* 새 카테고리 추가 */}
        <div className="flex gap-2">
          <input
            type="text"
            value={newLabel}
            onChange={(e) => setNewLabel(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleAdd()}
            placeholder={`새 ${activeTab === "type" ? "구분" : "상태"} 추가...`}
            className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-1 focus:ring-blue-500"
          />
          <button
            onClick={handleAdd}
            disabled={saving || !newLabel.trim()}
            className="px-4 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition disabled:opacity-50"
          >
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : "추가"}
          </button>
        </div>

        <p className="text-xs text-gray-400 mt-2">
          드래그하여 순서를 변경할 수 있습니다. 클릭하여 이름을 수정합니다.
        </p>

        {/* 버튼 */}
        <div className="flex justify-end gap-2 mt-4">
          <button
            onClick={onClose}
            className="px-5 py-2 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition"
          >
            취소
          </button>
          <button
            onClick={onSave}
            className="px-5 py-2 text-sm bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition"
          >
            저장
          </button>
        </div>
      </div>
    </Modal>
  );
}

function SortableCategoryRow({
  category,
  onUpdate,
  onDelete,
}: {
  category: TaskCategory;
  onUpdate: (id: string, label: string) => void;
  onDelete: (id: string) => void;
}) {
  const [editing, setEditing] = useState(false);
  const [label, setLabel] = useState(category.label);

  const {
    attributes,
    listeners,
    setNodeRef,
    transform,
    transition,
    isDragging,
  } = useSortable({ id: category.id });

  const style = {
    transform: CSS.Transform.toString(transform),
    transition,
    opacity: isDragging ? 0.5 : 1,
  };

  const handleSave = () => {
    if (label.trim() && label.trim() !== category.label) {
      onUpdate(category.id, label.trim());
    }
    setEditing(false);
  };

  // 카테고리 종류에 따라 색상 표시
  const color = category.kind === "type"
    ? getTypeColor(category.label)
    : getStatusColor(category.label);

  return (
    <div
      ref={setNodeRef}
      style={style}
      className={`flex items-center gap-2 px-3 py-2.5 bg-gray-50 rounded-lg ${isDragging ? "ring-2 ring-blue-300 shadow-md" : ""}`}
    >
      {/* 드래그 핸들 */}
      <div
        {...attributes}
        {...listeners}
        className="cursor-grab active:cursor-grabbing text-gray-400 hover:text-gray-600 flex-shrink-0"
      >
        <GripVertical size={16} />
      </div>

      {/* 색상 미리보기 */}
      <span className={`text-xs font-semibold px-2.5 py-0.5 rounded-full ${color.bg} ${color.text} flex-shrink-0`}>
        {category.label}
      </span>

      {editing ? (
        <input
          type="text"
          value={label}
          onChange={(e) => setLabel(e.target.value)}
          onBlur={handleSave}
          onKeyDown={(e) => e.key === "Enter" && handleSave()}
          autoFocus
          className="flex-1 px-2 py-1 text-sm border border-blue-300 rounded focus:outline-none focus:ring-1 focus:ring-blue-500"
        />
      ) : (
        <span
          className="flex-1 text-sm text-gray-700 cursor-pointer hover:text-blue-600"
          onClick={() => setEditing(true)}
        >
          {category.label}
        </span>
      )}
      <button
        onClick={() => onDelete(category.id)}
        className="text-gray-400 hover:text-red-500 transition flex-shrink-0"
      >
        <Trash2 size={14} />
      </button>
    </div>
  );
}

// ============================================
// 공용 Modal 컴포넌트
// ============================================

function Modal({
  children,
  onClose,
  wide,
}: {
  children: React.ReactNode;
  onClose: () => void;
  wide?: boolean;
}) {
  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div
        className={`bg-white rounded-xl shadow-lg p-6 mx-4 relative ${
          wide ? "w-full max-w-lg" : "w-full max-w-sm"
        }`}
      >
        <button
          onClick={onClose}
          className="absolute top-3 right-3 text-gray-400 hover:text-gray-600"
        >
          <X size={18} />
        </button>
        {children}
      </div>
    </div>
  );
}
