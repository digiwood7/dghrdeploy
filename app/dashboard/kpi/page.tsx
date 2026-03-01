"use client";

import React, { useState, useEffect, useCallback } from "react";
import { Settings, Printer } from "lucide-react";
import type { KpiSetting, KpiCompanyActual } from "@/types/kpi";
import type { Employee } from "@/types/employee";
import type { Department } from "@/types/department";
import {
  getKpiSettings,
  getKpiCompanyActuals,
  upsertKpiCompanyActuals,
  getEmployees,
  getDepartments,
} from "@/lib/api/client";
import KpiSettingsModal from "@/components/KpiSettingsModal";
import "./kpi-print.css";

const MONTHS = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];

function clamp(v: number, min: number, max: number) {
  return Math.min(max, Math.max(min, v));
}

function calcAchievementRate(actual: number, target: number, isInverse: boolean): number {
  if (target === 0) return 0;
  return isInverse ? target / actual : actual / target;
}

// 특정 setting의 연간 누계 달성률 (월별 목표가 있으면 각 월별 목표 대비, 없으면 단일 target_value 대비)
function calcYearlyRate(
  setting: KpiSetting,
  actuals: KpiCompanyActual[],
): number | null {
  // 전월까지만 집계 (현재 2월이면 1월까지만)
  const currentMonth = new Date().getMonth(); // 0-based: 0=1월, 1=2월, ...
  const maxMonth = currentMonth; // 전월까지 (currentMonth=1이면 month<=1, 즉 1월까지)
  const items = actuals.filter((a) => a.setting_id === setting.id && a.month <= maxMonth);
  if (items.length === 0) return null;
  const mt = setting.monthly_targets;

  // % 값 또는 누계 계산: 마지막 월의 값이 연간 누계
  if (setting.is_percentage || setting.is_cumulative) {
    const sortedItems = [...items].sort((a, b) => b.month - a.month);
    const lastItem = sortedItems[0];
    if (!lastItem) return null;
    const lastTarget = mt ? (mt[String(lastItem.month)] || 0) : (setting.target_value || 0);
    if (lastTarget === 0) return null;
    return setting.is_inverse ? lastTarget / lastItem.actual_value : lastItem.actual_value / lastTarget;
  }

  // 일반 값: 합산
  if (mt && Object.keys(mt).length > 0) {
    // 월별 목표 합산 vs 실적 합산
    let totalTarget = 0;
    let totalActual = 0;
    for (const a of items) {
      const mTarget = mt[String(a.month)] || 0;
      totalTarget += mTarget;
      totalActual += a.actual_value;
    }
    if (totalTarget === 0) return null;
    return setting.is_inverse ? totalTarget / totalActual : totalActual / totalTarget;
  }
  // 단일 target_value
  const target = setting.target_value || 0;
  if (target === 0) return null;
  const rates = items.map((a) => calcAchievementRate(a.actual_value, target, setting.is_inverse));
  return rates.reduce((a, b) => a + b, 0) / rates.length;
}

// 입력 키: settingId_month
function inputKey(settingId: string, month: number) {
  return `${settingId}_${month}`;
}

function buildSaveItems(inputs: Record<string, string>, year: number) {
  return Object.entries(inputs)
    .filter(([, v]) => v !== "")
    .map(([key, val]) => {
      const [settingId, m] = key.split("_");
      return { setting_id: settingId, year, month: Number(m), actual_value: Number(val) };
    });
}

export default function KpiPage() {
  const [year, setYear] = useState(new Date().getFullYear());
  const [selectedDeptId, setSelectedDeptId] = useState<string>("");

  const [departments, setDepartments] = useState<Department[]>([]);
  const [currentUser, setCurrentUser] = useState<{
    id: string;
    role: string;
    department_id: string;
    department_name: string;
    name: string;
  } | null>(null);
  const [employees, setEmployees] = useState<Employee[]>([]);
  const [selectedEmployeeId, setSelectedEmployeeId] = useState<string>("");

  // KPI 데이터
  const [companySettings, setCompanySettings] = useState<KpiSetting[]>([]);
  const [teamSettings, setTeamSettings] = useState<KpiSetting[]>([]);
  const [personalSettings, setPersonalSettings] = useState<KpiSetting[]>([]);
  const [companyActuals, setCompanyActuals] = useState<KpiCompanyActual[]>([]);
  const [teamActuals, setTeamActuals] = useState<KpiCompanyActual[]>([]);
  const [personalActuals, setPersonalActuals] = useState<KpiCompanyActual[]>([]);

  const [showSettings, setShowSettings] = useState(false);
  const [saving, setSaving] = useState(false);

  // 월별 입력: key = "settingId_month"
  const [companyInputs, setCompanyInputs] = useState<Record<string, string>>({});
  const [teamInputs, setTeamInputs] = useState<Record<string, string>>({});
  const [personalInputs, setPersonalInputs] = useState<Record<string, string>>({});

  const isSuperAdmin = currentUser?.role === "super_admin";
  const isManager = currentUser?.role === "manager";
  const userDeptId = currentUser?.department_id || null;

  // 초기 로드
  useEffect(() => {
    (async () => {
      try {
        const [depts, userRes] = await Promise.all([
          getDepartments(),
          fetch("/api/current-user"),
        ]);

        // 부서 순서: 관리팀 -> 생산팀 -> 디자인마케팅팀
        const deptOrder = ["관리팀", "생산팀", "디자인마케팅팀"];
        const sortedDepts = depts.sort((a, b) => {
          const indexA = deptOrder.indexOf(a.name);
          const indexB = deptOrder.indexOf(b.name);
          if (indexA === -1 && indexB === -1) return 0;
          if (indexA === -1) return 1;
          if (indexB === -1) return -1;
          return indexA - indexB;
        });

        setDepartments(sortedDepts);
        const data = await userRes.json();
        if (data.id) {
          setCurrentUser({
            id: data.id,
            role: data.role,
            department_id: data.department_id,
            department_name: data.department_name || "",
            name: data.name,
          });
          setSelectedEmployeeId(data.id);
          if (data.role !== "super_admin" && data.department_id) {
            setSelectedDeptId(data.department_id);
          } else if (depts.length > 0) {
            setSelectedDeptId(depts[0].id);
          }
        }
      } catch (e) {
        console.error(e);
      }
    })();
  }, []);

  // 직원 목록 로드: super_admin은 전체, 일반/매니저는 같은 부서 팀원
  useEffect(() => {
    if (!currentUser) return;
    getEmployees().then((allEmps) => {
      if (isSuperAdmin) {
        setEmployees(allEmps);
      } else if (currentUser.department_id) {
        const teamMembers = allEmps.filter(
          (e) => e.department_id === currentUser.department_id
        );
        setEmployees(teamMembers);
      }
    }).catch(console.error);
  }, [currentUser, isSuperAdmin]);

  // 회사/팀 데이터 로드
  const loadData = useCallback(async () => {
    if (!selectedDeptId) return;
    try {
      const [cs, ts, ca, ta] = await Promise.all([
        getKpiSettings({ category: "company" }),
        getKpiSettings({ category: "team", department_id: selectedDeptId }),
        getKpiCompanyActuals({ year }),
        getKpiCompanyActuals({ year }),
      ]);
      setCompanySettings(cs);
      setTeamSettings(ts);

      const companyIds = new Set(cs.map((s) => s.id));
      setCompanyActuals(ca.filter((a) => companyIds.has(a.setting_id)));

      const teamIds = new Set(ts.map((s) => s.id));
      setTeamActuals(ta.filter((a) => teamIds.has(a.setting_id)));

      // 전체 월 입력값 로드
      const ci: Record<string, string> = {};
      ca.filter((a) => companyIds.has(a.setting_id)).forEach((a) => {
        ci[inputKey(a.setting_id, a.month)] = String(a.actual_value);
      });
      setCompanyInputs(ci);

      const ti: Record<string, string> = {};
      ta.filter((a) => teamIds.has(a.setting_id)).forEach((a) => {
        ti[inputKey(a.setting_id, a.month)] = String(a.actual_value);
      });
      setTeamInputs(ti);
    } catch (e) {
      console.error(e);
    }
  }, [year, selectedDeptId]);

  useEffect(() => { loadData(); }, [loadData]);

  // 개인평가 로드
  const loadPersonalData = useCallback(async () => {
    if (!selectedEmployeeId) return;
    try {
      const [ps, pa] = await Promise.all([
        getKpiSettings({ category: "personal", employee_id: selectedEmployeeId }),
        getKpiCompanyActuals({ year }),
      ]);
      setPersonalSettings(ps);
      const personalIds = new Set(ps.map((s) => s.id));
      const filteredActuals = pa.filter((a) => personalIds.has(a.setting_id));
      setPersonalActuals(filteredActuals);

      const pi: Record<string, string> = {};
      filteredActuals.forEach((a) => {
        pi[inputKey(a.setting_id, a.month)] = String(a.actual_value);
      });
      setPersonalInputs(pi);
    } catch (e) {
      console.error(e);
    }
  }, [year, selectedEmployeeId]);

  useEffect(() => { loadPersonalData(); }, [loadPersonalData]);

  // 계수 계산 (연간)
  function calcCoefficient(settings: KpiSetting[], actuals: KpiCompanyActual[]): number {
    if (settings.length === 0) return 1;
    const rates: number[] = [];
    for (const s of settings) {
      const r = calcYearlyRate(s, actuals);
      if (r != null) rates.push(r);
    }
    if (rates.length === 0) return 1;
    return clamp(rates.reduce((a, b) => a + b, 0) / rates.length, 0.8, 1.2);
  }

  const coeffA = calcCoefficient(companySettings, companyActuals);
  const coeffB = calcCoefficient(teamSettings, teamActuals);

  // 개인평가 계수 (월별 목표 대비 달성률 평균, 0.8~1.2 클램프 없이 합계 점수)
  function getPersonalTotal(): number {
    // 개인평가: 각 항목의 월별 실적 누계 합산 (전월까지만)
    const maxCalcMonth = new Date().getMonth(); // 0-based: 2월이면 1 → 1월까지
    let total = 0;
    for (const s of personalSettings) {
      if (s.is_percentage || s.is_cumulative) {
        // % 값 또는 누계: 전월까지 마지막 입력된 월의 값
        let lastValue = 0;
        for (let m = maxCalcMonth; m >= 1; m--) {
          const v = Number(personalInputs[inputKey(s.id, m)] || 0);
          if (v !== 0) {
            lastValue = v;
            break;
          }
        }
        total += lastValue;
      } else {
        // 일반 값: 전월까지만 합산
        const sum = MONTHS.filter(m => m <= maxCalcMonth).reduce((sum, m) => {
          const v = Number(personalInputs[inputKey(s.id, m)] || 0);
          return sum + v;
        }, 0);
        total += sum;
      }
    }
    return total;
  }

  const personalTotal = getPersonalTotal();
  const finalScore = coeffA * coeffB * personalTotal;
  const grade = finalScore >= 90 ? "S" : finalScore >= 80 ? "A" : finalScore >= 70 ? "B" : "C";

  const canEditCompany = isSuperAdmin;
  const canEditTeam = isSuperAdmin || (isManager && userDeptId === selectedDeptId);
  const canEditPersonal = isSuperAdmin || selectedEmployeeId === currentUser?.id;

  // 저장
  const handleSave = async () => {
    setSaving(true);
    try {
      // 회사 KPI
      if (canEditCompany) {
        const items = buildSaveItems(companyInputs, year);
        if (items.length > 0) await upsertKpiCompanyActuals(items);
      }

      // 팀 KPI
      if (canEditTeam) {
        const items = buildSaveItems(teamInputs, year);
        if (items.length > 0) await upsertKpiCompanyActuals(items);
      }

      // 개인평가 (월별)
      if (canEditPersonal) {
        const items = buildSaveItems(personalInputs, year);
        if (items.length > 0) await upsertKpiCompanyActuals(items);
      }

      alert("저장되었습니다.");
      await loadData();
      await loadPersonalData();
    } catch (error) {
      alert(error instanceof Error ? error.message : "저장에 실패했습니다.");
    } finally {
      setSaving(false);
    }
  };

  // ──────── 공통 월별 테이블 렌더러 ────────
  function renderMonthlyTable(
    settings: KpiSetting[],
    actuals: KpiCompanyActual[],
    inputs: Record<string, string>,
    setInputs: (v: Record<string, string>) => void,
    canEdit: boolean,
    colorClass: string,
    emptyMsg: string,
  ) {
    if (settings.length === 0) {
      return <p className="text-slate-400 text-xs py-2 text-center">{emptyMsg}</p>;
    }
    return (
      <div className="overflow-x-auto bg-white rounded border shadow-sm">
        <table className="w-full text-xs text-center whitespace-nowrap">
          <thead className="bg-slate-100 text-slate-600">
            <tr>
              <th className="px-2 py-1 text-left font-medium sticky left-0 bg-slate-100 min-w-[120px]">항목</th>
              <th className="px-1 py-1 font-medium w-10"></th>
              {MONTHS.map((m) => (
                <th key={m} className="px-1 py-1 font-medium w-16">{m}월</th>
              ))}
              <th className="px-1 py-1 font-medium w-16">누계</th>
              <th className="px-1 py-1 font-medium w-16">달성률</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {settings.map((s) => {
              const mt = s.monthly_targets;

              // 입력된 마지막 월 찾기 (전월까지만 집계)
              const maxCalcMonth = new Date().getMonth(); // 0-based: 2월이면 1 → 1월까지
              let lastInputMonth = 0;
              for (let m = maxCalcMonth; m >= 1; m--) {
                const v = Number(inputs[inputKey(s.id, m)] || 0);
                if (v !== 0 || inputs[inputKey(s.id, m)] !== undefined && inputs[inputKey(s.id, m)] !== "") {
                  lastInputMonth = m;
                  break;
                }
              }

              // 목표 누계 계산
              let monthlyTargetTotal: number | null;
              let monthlyTargetForRate: number = 0; // 달성률 계산용 목표
              if (s.is_percentage || s.is_cumulative) {
                // % 값 또는 누계 계산: 전월까지의 마지막 목표값
                if (mt) {
                  let lastTarget = 0;
                  for (let m = maxCalcMonth; m >= 1; m--) {
                    const target = mt[String(m)] || 0;
                    if (target !== 0) {
                      lastTarget = target;
                      break;
                    }
                  }
                  monthlyTargetTotal = lastTarget || null;
                  monthlyTargetForRate = lastTarget;
                } else {
                  monthlyTargetTotal = s.target_value;
                  monthlyTargetForRate = s.target_value || 0;
                }
              } else {
                // 일반 값: 전월까지 합산 (화면 표시용)
                monthlyTargetTotal = mt
                  ? MONTHS.filter(m => m <= maxCalcMonth).reduce((sum, m) => sum + (mt[String(m)] || 0), 0)
                  : s.target_value;

                // 달성률 계산용: 입력된 달까지만 합산 (전월 이내)
                if (lastInputMonth > 0) {
                  if (mt) {
                    for (let m = 1; m <= lastInputMonth; m++) {
                      monthlyTargetForRate += mt[String(m)] || 0;
                    }
                  } else {
                    monthlyTargetForRate = s.target_value || 0;
                  }
                } else {
                  monthlyTargetForRate = monthlyTargetTotal || 0;
                }
              }

              // 실적 누계 계산 (입력값 기반 - 실시간 반영)
              let actualTotal: number | string;
              let actualTotalNum: number = 0;
              if (s.is_percentage || s.is_cumulative) {
                // % 값 또는 누계 계산: 전월까지 마지막 입력된 월의 값이 연간 누계
                let lastValue = 0;
                for (let m = maxCalcMonth; m >= 1; m--) {
                  const v = Number(inputs[inputKey(s.id, m)] || 0);
                  if (v !== 0) {
                    lastValue = v;
                    break;
                  }
                }
                actualTotal = lastValue || "-";
                actualTotalNum = lastValue;
              } else {
                // 일반 값: 전체 합산 (화면 표시용 - 전월까지)
                const sum = MONTHS.filter(m => m <= maxCalcMonth).reduce((sum, m) => {
                  const v = Number(inputs[inputKey(s.id, m)] || 0);
                  return sum + v;
                }, 0);
                actualTotal = sum;

                // 달성률 계산용: 입력된 달까지만 합산
                if (lastInputMonth > 0) {
                  for (let m = 1; m <= lastInputMonth; m++) {
                    actualTotalNum += Number(inputs[inputKey(s.id, m)] || 0);
                  }
                } else {
                  actualTotalNum = sum;
                }
              }

              // 달성률 계산 (실시간 - 입력값 기반)
              let rate: number | null = null;
              if (monthlyTargetForRate !== 0) {
                if (actualTotalNum !== 0) {
                  rate = s.is_inverse
                    ? monthlyTargetForRate / actualTotalNum
                    : actualTotalNum / monthlyTargetForRate;
                } else {
                  rate = 0; // 목표는 있지만 실적이 0이면 달성률 0%
                }
              }
              return (
                <React.Fragment key={s.id}>
                  {/* 목표 행 */}
                  <tr className="bg-slate-50/50">
                    <td rowSpan={2} className="px-2 py-1 text-left font-medium text-slate-700 sticky left-0 bg-white border-r">
                      {s.name}
                      {s.is_inverse && <span className="text-red-400 text-[10px] ml-1">역산</span>}
                      {s.is_percentage && <span className="text-blue-500 text-[10px] ml-1">%</span>}
                      {s.is_cumulative && <span className="text-purple-500 text-[10px] ml-1">누계</span>}
                    </td>
                    <td className="px-1 py-0.5 text-[10px] text-slate-400 font-medium">목표</td>
                    {MONTHS.map((m) => {
                      const target = mt ? (mt[String(m)] ?? "-") : (s.target_value ?? "-");
                      return (
                        <td key={m} className="px-1 py-0.5 text-slate-400 font-medium">
                          {target}
                        </td>
                      );
                    })}
                    <td className="px-1 py-0.5 font-bold text-slate-500">{monthlyTargetTotal ?? "-"}</td>
                    <td rowSpan={2} className="px-1 py-1 font-bold border-l">
                      {rate != null ? (
                        <span className={rate >= 1 ? "text-green-600" : "text-red-500"}>
                          {(rate * 100).toFixed(1)}%
                        </span>
                      ) : "-"}
                    </td>
                  </tr>
                  {/* 실적 행 */}
                  <tr>
                    <td className="px-1 py-0.5 text-[10px] text-blue-500 font-medium">실적</td>
                    {MONTHS.map((m) => {
                      const key = inputKey(s.id, m);
                      return (
                        <td key={m} className="px-1 py-0.5">
                          {canEdit ? (
                            <input
                              type="number"
                              step="any"
                              value={inputs[key] || ""}
                              onChange={(e) => setInputs({ ...inputs, [key]: e.target.value })}
                              className={`w-14 px-1 py-0.5 text-center border rounded text-xs font-bold ${colorClass} focus:outline-none focus:ring-1`}
                            />
                          ) : (
                            <span className="font-bold text-slate-600">{inputs[key] || "-"}</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="px-1 py-0.5 font-bold text-blue-600">{actualTotal || "-"}</td>
                  </tr>
                </React.Fragment>
              );
            })}
          </tbody>
        </table>
      </div>
    );
  }

  const gradeLabel: Record<string, string> = {
    S: "S등급 (탁월)", A: "A등급 (우수)", B: "B등급 (보통)", C: "C등급 (노력요함)",
  };
  const gradeBadgeColors: Record<string, string> = {
    S: "bg-blue-600 text-white", A: "bg-green-600 text-white", B: "bg-yellow-500 text-white", C: "bg-red-500 text-white",
  };

  return (
    <>
      <div className="pt-16 p-2 md:p-4 max-w-[1200px] mx-auto kpi-container">
        <div className="bg-white shadow-xl rounded-xl overflow-hidden">

        {/* Header */}
        <header className="kpi-header bg-slate-800 text-white p-3 md:p-4 flex justify-between items-center">
          <div>
            <h1 className="text-xl md:text-2xl font-bold tracking-wide">DIGIWOOD</h1>
            <p className="text-xs md:text-sm text-slate-400">{year}년도 성과 평가 및 성과급 산출 시스템</p>
          </div>
          <div className="flex items-center gap-3 no-print">
            <select
              value={year}
              onChange={(e) => setYear(Number(e.target.value))}
              className="px-3 py-1.5 bg-slate-700 border border-slate-600 rounded text-sm text-white"
            >
              {[2024, 2025, 2026, 2027].map((y) => (
                <option key={y} value={y}>{y}년</option>
              ))}
            </select>
            {isSuperAdmin && (
              <button
                onClick={() => setShowSettings(true)}
                className="p-2 text-slate-400 hover:text-white hover:bg-slate-700 rounded-lg transition"
                title="KPI 설정"
              >
                <Settings size={20} />
              </button>
            )}
          </div>
        </header>

        <main className="p-3 md:p-4 space-y-4">

          {/* A: 회사 공통 KPI */}
          <section className="border rounded-lg p-3 md:p-4 bg-slate-50">
            <div className="flex justify-between items-center mb-2">
              <h2 className="text-base md:text-lg font-bold text-slate-700 flex items-center gap-2">
                <span className="bg-blue-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs">A</span>
                회사 공통 KPI (경영 목표)
              </h2>
              <div className="text-xs bg-white px-2 py-0.5 rounded border shadow-sm">
                통합 계수(A): <span className="font-bold text-blue-600 text-sm">{coeffA.toFixed(2)}</span>
                <span className="text-slate-400 ml-1">(전월 data까지만 집계됩니다)</span>
              </div>
            </div>
            {renderMonthlyTable(
              companySettings, companyActuals, companyInputs, setCompanyInputs,
              canEditCompany, "text-blue-600 bg-blue-50", "회사 KPI 항목이 없습니다.",
            )}
            <p className="text-[10px] text-slate-400 mt-1">* 회사 계수는 최소 0.8 ~ 최대 1.2 사이에서 결정됩니다.</p>
          </section>

          {/* B: 팀별 KPI */}
          <section className="border rounded-lg p-3 md:p-4 bg-slate-50">
            <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-2 gap-2">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <h2 className="text-base md:text-lg font-bold text-slate-700 flex items-center gap-2 shrink-0">
                  <span className="bg-green-600 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs">B</span>
                  팀별 KPI
                  {/* 출력 시 선택된 부서명 표시 */}
                  <span className="hidden print-show text-sm font-normal text-slate-500">
                    ({departments.find(d => d.id === selectedDeptId)?.name})
                  </span>
                </h2>
                <div className="flex bg-white rounded-lg p-1 border no-print gap-1 shrink-0">
                  {departments.map((d) => (
                    <button
                      key={d.id}
                      onClick={() => setSelectedDeptId(d.id)}
                      className={`px-3 py-1 rounded text-sm font-medium transition-colors whitespace-nowrap ${
                        selectedDeptId === d.id
                          ? "bg-blue-100 text-blue-700"
                          : "text-slate-500 hover:bg-slate-100"
                      }`}
                    >
                      {d.name}
                    </button>
                  ))}
                </div>
                <div className="text-xs bg-white px-2 py-0.5 rounded border shadow-sm shrink-0">
                  팀 계수(B): <span className="font-bold text-green-600 text-sm">{coeffB.toFixed(2)}</span>
                </div>
              </div>
            </div>
            {renderMonthlyTable(
              teamSettings, teamActuals, teamInputs, setTeamInputs,
              canEditTeam, "text-green-600 bg-green-50", "팀 KPI 항목이 없습니다.",
            )}
          </section>

          {/* C: 개인평가 */}
          <section className="border rounded-lg p-3 md:p-4 bg-slate-50">
            <div className="flex flex-col md:flex-row md:justify-between md:items-center mb-2 gap-2">
              <div className="flex items-center gap-2 overflow-x-auto pb-1">
                <h2 className="text-base md:text-lg font-bold text-slate-700 flex items-center gap-2 shrink-0">
                  <span className="bg-orange-500 text-white w-6 h-6 rounded-full flex items-center justify-center text-xs">C</span>
                  개인 평가 (100점 만점)
                  {/* 출력 시 선택된 직원명 표시 */}
                  <span className="hidden print-show text-sm font-normal text-slate-500">
                    ({employees.find(e => e.id === selectedEmployeeId)?.name || currentUser?.name})
                  </span>
                </h2>
                {employees.length > 1 && (
                  <select
                    value={selectedEmployeeId}
                    onChange={(e) => setSelectedEmployeeId(e.target.value)}
                    className="no-print border-b border-slate-300 bg-transparent px-2 py-1 focus:outline-none focus:border-blue-500 font-medium text-sm shrink-0"
                  >
                    {employees.map((emp) => (
                      <option key={emp.id} value={emp.id}>
                        {emp.name} ({emp.position || emp.role})
                      </option>
                    ))}
                  </select>
                )}
                <div className="text-xs bg-white px-2 py-0.5 rounded border shadow-sm shrink-0">
                  개인 합계(C): <span className="font-bold text-orange-600 text-sm">{personalTotal}</span>
                </div>
              </div>
            </div>

            {renderMonthlyTable(
              personalSettings, personalActuals, personalInputs, setPersonalInputs,
              canEditPersonal, "text-orange-600 bg-orange-50", "개인평가 항목이 없습니다.",
            )}
          </section>

          {/* 최종 결과 */}
          <section className="final-section bg-slate-800 text-white rounded-xl p-2 md:p-4 shadow-2xl">
            <div className="flex flex-row justify-between items-center gap-2 md:gap-4">
              <div className="flex-1">
                <h3 className="text-slate-400 text-[10px] md:text-xs uppercase tracking-wider hidden md:block mb-1">Calculation Logic</h3>
                <div className="flex items-center gap-1 md:gap-2 text-sm md:text-xl font-mono opacity-90">
                  <div className="text-center">
                    <div className="text-[8px] md:text-[10px] text-slate-500 mb-0.5 hidden md:block">Company(A)</div>
                    <span className="text-blue-300 text-xs md:text-lg">{coeffA.toFixed(2)}</span>
                  </div>
                  <span className="text-slate-500 text-xs md:text-base">&times;</span>
                  <div className="text-center">
                    <div className="text-[8px] md:text-[10px] text-slate-500 mb-0.5 hidden md:block">Team(B)</div>
                    <span className="text-green-300 text-xs md:text-lg">{coeffB.toFixed(2)}</span>
                  </div>
                  <span className="text-slate-500 text-xs md:text-base">&times;</span>
                  <div className="text-center">
                    <div className="text-[8px] md:text-[10px] text-slate-500 mb-0.5 hidden md:block">Personal(C)</div>
                    <span className="text-orange-300 text-xs md:text-lg">{personalTotal}</span>
                  </div>
                  <span className="text-slate-500 text-xs md:text-base">=</span>
                </div>
              </div>
              <div className="text-right border-l border-slate-600 pl-2 md:pl-4">
                <div className="text-[10px] md:text-xs text-slate-400 mb-0.5 hidden md:block">최종 성과 점수</div>
                <div className="text-2xl md:text-4xl font-bold tracking-tight text-white">
                  {finalScore.toFixed(1)}
                  <span className="text-xs md:text-sm font-normal text-slate-500">점</span>
                </div>
                <div className={`mt-0.5 md:mt-1 inline-block px-1.5 md:px-2 py-0.5 rounded text-[10px] md:text-xs font-bold ${gradeBadgeColors[grade]}`}>
                  {gradeLabel[grade]}
                </div>
              </div>
            </div>
          </section>

          {/* Actions */}
          <div className="no-print flex justify-end gap-3 pb-0">
            <button
              onClick={handleSave}
              disabled={saving}
              className="px-4 py-1.5 rounded bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium shadow-lg transition-colors disabled:opacity-50"
            >
              {saving ? "저장 중..." : "저장"}
            </button>
            <button
              onClick={() => window.print()}
              className="px-4 py-1.5 rounded border border-slate-300 hover:bg-slate-50 text-slate-600 text-sm font-medium transition-colors flex items-center gap-2"
            >
              <Printer size={14} />
              평가서 출력 (A4)
            </button>
          </div>

        </main>
      </div>

      <div className="no-print">
        <KpiSettingsModal
          isOpen={showSettings}
          onClose={() => setShowSettings(false)}
          onSaved={() => { loadData(); loadPersonalData(); }}
        />
      </div>
    </div>
    </>
  );
}
