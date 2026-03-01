"use client";

import { useState, useEffect } from "react";
import { X, Plus, Trash2, Save } from "lucide-react";
import type { KpiSetting, KpiSettingInsert } from "@/types/kpi";
import type { Employee } from "@/types/employee";
import type { Department } from "@/types/department";
import {
  getKpiSettings,
  createKpiSetting,
  updateKpiSetting,
  deleteKpiSetting,
  getEmployees,
  getDepartments,
} from "@/lib/api/client";

const TABS = [
  { key: "company", label: "회사 공통" },
  { key: "team", label: "팀별 KPI" },
  { key: "personal", label: "개인평가" },
] as const;

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

type Props = {
  isOpen: boolean;
  onClose: () => void;
  onSaved: () => void;
};

export default function KpiSettingsModal({ isOpen, onClose, onSaved }: Props) {
  const [activeTab, setActiveTab] = useState<"company" | "team" | "personal">("company");
  const [settings, setSettings] = useState<KpiSetting[]>([]);
  const [loading, setLoading] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);

  const [departments, setDepartments] = useState<Department[]>([]);
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");

  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");

  // 새 항목 폼
  const [newName, setNewName] = useState("");
  const [newDescription, setNewDescription] = useState("");
  const [newTargetValue, setNewTargetValue] = useState("");
  const [newMaxScore, setNewMaxScore] = useState("");
  const [newIsInverse, setNewIsInverse] = useState(false);
  const [newIsPercentage, setNewIsPercentage] = useState(false);
  const [newIsCumulative, setNewIsCumulative] = useState(false);
  const [newSubCategory, setNewSubCategory] = useState("");
  const [newMonthlyTargets, setNewMonthlyTargets] = useState<Record<string, string>>({});

  // 편집 폼
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editTargetValue, setEditTargetValue] = useState("");
  const [editMaxScore, setEditMaxScore] = useState("");
  const [editIsInverse, setEditIsInverse] = useState(false);
  const [editIsPercentage, setEditIsPercentage] = useState(false);
  const [editIsCumulative, setEditIsCumulative] = useState(false);
  const [editSubCategory, setEditSubCategory] = useState("");
  const [editMonthlyTargets, setEditMonthlyTargets] = useState<Record<string, string>>({});

  useEffect(() => {
    if (isOpen) {
      getDepartments().then((depts) => {
        setDepartments(depts);
        if (depts.length > 0 && !selectedDeptId) {
          setSelectedDeptId(depts[0].id);
        }
      }).catch(console.error);

      getEmployees().then((emps) => {
        setEmployees(emps);
        if (emps.length > 0 && !selectedEmployeeId) {
          setSelectedEmployeeId(emps[0].id);
        }
      }).catch(console.error);
    }
  }, [isOpen]);

  useEffect(() => {
    if (isOpen) fetchSettings();
  }, [isOpen, activeTab, selectedDeptId, selectedEmployeeId]);

  const fetchSettings = async () => {
    setLoading(true);
    try {
      const params: { category: string; department_id?: string; employee_id?: string } = { category: activeTab };
      if (activeTab === "team" && selectedDeptId) params.department_id = selectedDeptId;
      if (activeTab === "personal" && selectedEmployeeId) params.employee_id = selectedEmployeeId;
      const data = await getKpiSettings(params);
      setSettings(data);
    } catch (error) {
      console.error(error);
    } finally {
      setLoading(false);
    }
  };

  const resetNewForm = () => {
    setNewName("");
    setNewDescription("");
    setNewTargetValue("");
    setNewMaxScore("");
    setNewIsInverse(false);
    setNewIsPercentage(false);
    setNewIsCumulative(false);
    setNewSubCategory("");
    setNewMonthlyTargets({});
  };

  // 월별 목표 합계
  function sumMonthly(targets: Record<string, string>): number {
    return MONTHS.reduce((sum, m) => sum + (Number(targets[String(m)]) || 0), 0);
  }

  // Record<string, string> → Record<string, number> | null
  function toMonthlyTargetsJson(targets: Record<string, string>): Record<string, number> | null {
    const result: Record<string, number> = {};
    let hasValue = false;
    for (const m of MONTHS) {
      const v = Number(targets[String(m)]);
      if (v) {
        result[String(m)] = v;
        hasValue = true;
      }
    }
    return hasValue ? result : null;
  }

  const handleAdd = async () => {
    if (!newName.trim()) return;
    try {
      const monthlyJson = toMonthlyTargetsJson(newMonthlyTargets);
      const insert: KpiSettingInsert = {
        category: activeTab,
        department_id: activeTab === "team" ? selectedDeptId : null,
        employee_id: activeTab === "personal" ? selectedEmployeeId : null,
        name: newName.trim(),
        description: newDescription.trim() || null,
        target_value: newTargetValue ? Number(newTargetValue) : (monthlyJson ? sumMonthly(newMonthlyTargets) : null),
        max_score: newMaxScore ? Number(newMaxScore) : null,
        is_inverse: newIsInverse,
        is_percentage: newIsPercentage,
        is_cumulative: newIsCumulative,
        sort_order: settings.length + 1,
        sub_category: newSubCategory.trim() || null,
        monthly_targets: monthlyJson,
      };
      await createKpiSetting(insert);
      resetNewForm();
      await fetchSettings();
      onSaved();
    } catch (error) {
      alert(error instanceof Error ? error.message : "추가 실패");
    }
  };

  const startEdit = (s: KpiSetting) => {
    setEditingId(s.id);
    setEditName(s.name);
    setEditDescription(s.description || "");
    setEditTargetValue(s.target_value != null ? String(s.target_value) : "");
    setEditMaxScore(s.max_score != null ? String(s.max_score) : "");
    setEditIsInverse(s.is_inverse);
    setEditIsPercentage(s.is_percentage || false);
    setEditIsCumulative(s.is_cumulative || false);
    setEditSubCategory(s.sub_category || "");
    // monthly_targets → string record
    const mt: Record<string, string> = {};
    if (s.monthly_targets) {
      for (const [k, v] of Object.entries(s.monthly_targets)) {
        mt[k] = String(v);
      }
    }
    setEditMonthlyTargets(mt);
  };

  const handleUpdate = async (id: string) => {
    try {
      const monthlyJson = toMonthlyTargetsJson(editMonthlyTargets);
      await updateKpiSetting(id, {
        name: editName.trim(),
        description: editDescription.trim() || null,
        target_value: editTargetValue ? Number(editTargetValue) : (monthlyJson ? sumMonthly(editMonthlyTargets) : null),
        max_score: editMaxScore ? Number(editMaxScore) : null,
        is_inverse: editIsInverse,
        is_percentage: editIsPercentage,
        is_cumulative: editIsCumulative,
        sub_category: editSubCategory.trim() || null,
        monthly_targets: monthlyJson,
      });
      setEditingId(null);
      await fetchSettings();
      onSaved();
    } catch (error) {
      alert(error instanceof Error ? error.message : "수정 실패");
    }
  };

  const handleDelete = async (id: string) => {
    if (!confirm("이 항목을 삭제하시겠습니까?")) return;
    try {
      await deleteKpiSetting(id);
      await fetchSettings();
      onSaved();
    } catch (error) {
      alert(error instanceof Error ? error.message : "삭제 실패");
    }
  };

  if (!isOpen) return null;

  const isPersonal = activeTab === "personal";

  // 월별 목표 입력 테이블 렌더러
  function renderMonthlyTargetTable(
    targets: Record<string, string>,
    setTargets: (v: Record<string, string>) => void,
    isPercentage: boolean,
    isCumulative: boolean,
  ) {
    // 누계 계산
    let total: number | string;
    if (isPercentage || isCumulative) {
      // % 값 또는 누계: 마지막 입력된 월의 값
      let lastValue = 0;
      for (let m = 12; m >= 1; m--) {
        const v = Number(targets[String(m)] || 0);
        if (v !== 0) {
          lastValue = v;
          break;
        }
      }
      total = lastValue || "-";
    } else {
      // 일반 값: 합산
      total = sumMonthly(targets) || "-";
    }

    return (
      <div className="mt-2 overflow-x-auto">
        <table className="w-full text-xs text-center border">
          <thead className="bg-slate-50">
            <tr>
              {MONTHS.map((m) => (
                <th key={m} className="px-1 py-1 font-medium text-slate-500 border-r">{m}월</th>
              ))}
              <th className="px-2 py-1 font-bold text-slate-700 bg-slate-100">누계</th>
            </tr>
          </thead>
          <tbody>
            <tr>
              {MONTHS.map((m) => (
                <td key={m} className="px-0.5 py-1 border-r">
                  <input
                    type="number"
                    step="any"
                    value={targets[String(m)] || ""}
                    onChange={(e) => setTargets({ ...targets, [String(m)]: e.target.value })}
                    className="w-full px-1 py-1 text-center border rounded text-xs"
                    placeholder="-"
                  />
                </td>
              ))}
              <td className="px-2 py-1 font-bold text-blue-600 bg-slate-50">
                {total}
              </td>
            </tr>
          </tbody>
        </table>
      </div>
    );
  }

  // 읽기 전용 월별 목표 표시
  function renderMonthlyTargetDisplay(
    mt: Record<string, number> | null,
    isPercentage: boolean,
    isCumulative: boolean
  ) {
    if (!mt) return null;

    // 누계 계산
    let total: number | string;
    if (isPercentage || isCumulative) {
      // % 값 또는 누계: 마지막 입력된 월의 값
      let lastValue = 0;
      for (let m = 12; m >= 1; m--) {
        const v = mt[String(m)] || 0;
        if (v !== 0) {
          lastValue = v;
          break;
        }
      }
      total = lastValue || "-";
    } else {
      // 일반 값: 합산
      total = MONTHS.reduce((s, m) => s + (mt[String(m)] || 0), 0);
    }

    return (
      <div className="mt-1 overflow-x-auto">
        <div className="flex gap-1 text-[10px] text-slate-500">
          {MONTHS.map((m) => (
            <span key={m} className="bg-slate-50 px-1.5 py-0.5 rounded border">
              {m}월: <b className="text-slate-700">{mt[String(m)] ?? "-"}</b>
            </span>
          ))}
          <span className="bg-blue-50 px-1.5 py-0.5 rounded border border-blue-200 text-blue-700 font-bold">
            누계: {total}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-4xl mx-4 h-[85vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b">
          <h2 className="text-lg font-bold text-gray-800">KPI 항목 설정</h2>
          <button onClick={onClose} className="p-1 hover:bg-gray-100 rounded">
            <X size={20} />
          </button>
        </div>

        {/* Tabs */}
        <div className="flex border-b px-4">
          {TABS.map((tab) => (
            <button
              key={tab.key}
              onClick={() => { setActiveTab(tab.key); setEditingId(null); }}
              className={`px-4 py-2 text-sm font-medium border-b-2 transition ${
                activeTab === tab.key
                  ? "border-blue-500 text-blue-600"
                  : "border-transparent text-gray-500 hover:text-gray-700"
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>

        {/* Department selector (팀별 탭) */}
        {activeTab === "team" && (
          <div className="flex items-center gap-2 px-4 pt-3">
            <span className="text-xs text-slate-500 font-medium shrink-0">부서 선택:</span>
            {departments.map((d) => (
              <button
                key={d.id}
                onClick={() => { setSelectedDeptId(d.id); setEditingId(null); }}
                className={`px-3 py-1 text-xs rounded-full transition ${
                  selectedDeptId === d.id
                    ? "bg-blue-500 text-white font-medium"
                    : "bg-gray-100 text-gray-600 hover:bg-gray-200"
                }`}
              >
                {d.name}
              </button>
            ))}
          </div>
        )}

        {/* Employee selector (개인평가 탭) */}
        {activeTab === "personal" && (
          <div className="px-4 pt-3">
            <select
              value={selectedEmployeeId}
              onChange={(e) => { setSelectedEmployeeId(e.target.value); setEditingId(null); }}
              className="px-3 py-2 border rounded-lg text-sm w-full max-w-xs"
            >
              {employees.map((emp) => (
                <option key={emp.id} value={emp.id}>
                  {emp.name} ({emp.position || emp.role})
                </option>
              ))}
            </select>
          </div>
        )}

        {/* Content */}
        <div className="flex-1 overflow-y-auto p-4 space-y-3">
          {/* 현재 선택 정보 표시 */}
          {activeTab === "team" && selectedDeptId && (
            <div className="bg-blue-50 border border-blue-200 rounded-lg px-3 py-2 text-sm text-blue-700 font-medium">
              {departments.find(d => d.id === selectedDeptId)?.name} - 팀별 KPI 항목 ({settings.length}개)
            </div>
          )}
          {activeTab === "personal" && selectedEmployeeId && (
            <div className="bg-orange-50 border border-orange-200 rounded-lg px-3 py-2 text-sm text-orange-700 font-medium">
              {employees.find(e => e.id === selectedEmployeeId)?.name} - 개인평가 항목 ({settings.length}개)
            </div>
          )}

          {loading ? (
            <p className="text-center text-gray-400 py-8">로딩 중...</p>
          ) : (
            <>
              {settings.map((s) => (
                <div key={s.id} className="border rounded-lg p-3">
                  {editingId === s.id ? (
                    <div className="space-y-2">
                      <input
                        value={editName}
                        onChange={(e) => setEditName(e.target.value)}
                        className="w-full px-3 py-1.5 border rounded text-sm"
                        placeholder="지표명"
                      />
                      <input
                        value={editDescription}
                        onChange={(e) => setEditDescription(e.target.value)}
                        className="w-full px-3 py-1.5 border rounded text-sm"
                        placeholder="설명"
                      />
                      {isPersonal && (
                        <input
                          value={editSubCategory}
                          onChange={(e) => setEditSubCategory(e.target.value)}
                          className="w-full px-3 py-1.5 border rounded text-sm"
                          placeholder="구분 (업무성과/공통역량/다면평가)"
                        />
                      )}
                      <div className="flex gap-3">
                        <label className="flex items-center gap-1 text-xs text-gray-600">
                          <input
                            type="checkbox"
                            checked={editIsInverse}
                            onChange={(e) => setEditIsInverse(e.target.checked)}
                          />
                          역산
                        </label>
                        <label className="flex items-center gap-1 text-xs text-gray-600">
                          <input
                            type="checkbox"
                            checked={editIsPercentage}
                            onChange={(e) => setEditIsPercentage(e.target.checked)}
                          />
                          % 값
                        </label>
                        <label className="flex items-center gap-1 text-xs text-gray-600">
                          <input
                            type="checkbox"
                            checked={editIsCumulative}
                            onChange={(e) => setEditIsCumulative(e.target.checked)}
                          />
                          누계 계산
                        </label>
                      </div>
                      <p className="text-xs font-medium text-slate-500 mt-1">월별 목표값</p>
                      {renderMonthlyTargetTable(editMonthlyTargets, setEditMonthlyTargets, editIsPercentage, editIsCumulative)}
                      <div className="flex gap-2 justify-end">
                        <button
                          onClick={() => setEditingId(null)}
                          className="px-3 py-1 text-xs text-gray-600 border rounded hover:bg-gray-50"
                        >
                          취소
                        </button>
                        <button
                          onClick={() => handleUpdate(s.id)}
                          className="px-3 py-1 text-xs text-white bg-blue-500 rounded hover:bg-blue-600 flex items-center gap-1"
                        >
                          <Save size={12} /> 저장
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div>
                      <div className="flex items-center justify-between">
                        <div>
                          <div className="font-medium text-sm">{s.name}</div>
                          <div className="text-xs text-gray-500">
                            {s.description}
                            {s.target_value != null && ` | 연간 누계: ${s.target_value}`}
                            {s.max_score != null && ` | 배점: ${s.max_score}점`}
                            {s.is_inverse && " | 역산"}
                            {s.is_percentage && " | % 값"}
                            {s.is_cumulative && " | 누계 계산"}
                            {s.sub_category && ` | ${s.sub_category}`}
                          </div>
                        </div>
                        <div className="flex gap-1">
                          <button
                            onClick={() => startEdit(s)}
                            className="px-2 py-1 text-xs text-blue-600 hover:bg-blue-50 rounded"
                          >
                            수정
                          </button>
                          <button
                            onClick={() => handleDelete(s.id)}
                            className="p-1 text-red-500 hover:bg-red-50 rounded"
                          >
                            <Trash2 size={14} />
                          </button>
                        </div>
                      </div>
                      {renderMonthlyTargetDisplay(s.monthly_targets, s.is_percentage || false, s.is_cumulative || false)}
                    </div>
                  )}
                </div>
              ))}

              {/* 새 항목 추가 */}
              <div className="border-2 border-dashed rounded-lg p-3 space-y-2">
                <p className="text-xs font-medium text-gray-500">새 항목 추가</p>
                <input
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  className="w-full px-3 py-1.5 border rounded text-sm"
                  placeholder="지표명"
                />
                <input
                  value={newDescription}
                  onChange={(e) => setNewDescription(e.target.value)}
                  className="w-full px-3 py-1.5 border rounded text-sm"
                  placeholder="설명 / 평가 기준"
                />
                {isPersonal && (
                  <input
                    value={newSubCategory}
                    onChange={(e) => setNewSubCategory(e.target.value)}
                    className="w-full px-3 py-1.5 border rounded text-sm"
                    placeholder="구분 (업무성과/공통역량/다면평가)"
                  />
                )}
                <div className="flex gap-3">
                  <label className="flex items-center gap-1 text-xs text-gray-600">
                    <input
                      type="checkbox"
                      checked={newIsInverse}
                      onChange={(e) => setNewIsInverse(e.target.checked)}
                    />
                    역산
                  </label>
                  <label className="flex items-center gap-1 text-xs text-gray-600">
                    <input
                      type="checkbox"
                      checked={newIsPercentage}
                      onChange={(e) => setNewIsPercentage(e.target.checked)}
                    />
                    % 값
                  </label>
                  <label className="flex items-center gap-1 text-xs text-gray-600">
                    <input
                      type="checkbox"
                      checked={newIsCumulative}
                      onChange={(e) => setNewIsCumulative(e.target.checked)}
                    />
                    누계 계산
                  </label>
                </div>
                <p className="text-xs font-medium text-slate-500">월별 목표값</p>
                {renderMonthlyTargetTable(newMonthlyTargets, setNewMonthlyTargets, newIsPercentage, newIsCumulative)}
                <button
                  onClick={handleAdd}
                  disabled={!newName.trim()}
                  className="w-full flex items-center justify-center gap-1 px-3 py-2 text-sm text-white bg-green-500 rounded-lg hover:bg-green-600 disabled:opacity-50 font-medium"
                >
                  <Plus size={14} /> 항목 추가 {activeTab === "team" && selectedDeptId && `(${departments.find(d => d.id === selectedDeptId)?.name})`}
                </button>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex justify-end p-4 border-t bg-gray-50 rounded-b-xl">
          <button
            onClick={onClose}
            className="px-6 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700"
          >
            설정 완료
          </button>
        </div>
      </div>
    </div>
  );
}
