"use client";

import { useState, useMemo } from "react";
import { X } from "lucide-react";

interface SalaryInfoModalProps {
  bankName: string;
  accountNumber: string;
  baseSalary: string;
  mealAllowance: string;
  transportationAllowance: string;
  currentUserRole?: "user" | "manager" | "super_admin";
  onClose: () => void;
  onSave: (data: {
    bankName: string;
    accountNumber: string;
    baseSalary: string;
    mealAllowance: string;
    transportationAllowance: string;
    ordinaryWage: number;
  }) => void;
}

// 월 소정근로시간 (주 40시간 기준)
const MONTHLY_WORKING_HOURS = 209;

export default function SalaryInfoModal({
  bankName: initialBankName,
  accountNumber: initialAccountNumber,
  baseSalary: initialBaseSalary,
  mealAllowance: initialMealAllowance,
  transportationAllowance: initialTransportationAllowance,
  currentUserRole,
  onClose,
  onSave,
}: SalaryInfoModalProps) {
  // 총괄책임자만 급여 항목 수정 가능
  const canEditSalary = currentUserRole === "super_admin";
  const [bankName, setBankName] = useState(initialBankName);
  const [accountNumber, setAccountNumber] = useState(initialAccountNumber);
  const [baseSalary, setBaseSalary] = useState(initialBaseSalary);
  const [mealAllowance, setMealAllowance] = useState(initialMealAllowance);
  const [transportationAllowance, setTransportationAllowance] = useState(initialTransportationAllowance);

  // 시간당 통상임금 자동 계산: (기본급 + 식대 + 자가운전보조금) / 209
  const ordinaryWage = useMemo(() => {
    const base = parseFloat(baseSalary) || 0;
    const meal = parseFloat(mealAllowance) || 0;
    const transport = parseFloat(transportationAllowance) || 0;
    const total = base + meal + transport;
    if (total === 0) return 0;
    return Math.round(total / MONTHLY_WORKING_HOURS);
  }, [baseSalary, mealAllowance, transportationAllowance]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSave({
      bankName,
      accountNumber,
      baseSalary,
      mealAllowance,
      transportationAllowance,
      ordinaryWage,
    });
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-[60] px-4">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-md">
        <div className="flex items-center justify-between p-3 border-b border-gray-200">
          <h2 className="text-base font-bold text-gray-800">급여 및 계약 정보</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition"
          >
            <X size={18} className="text-gray-600" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-4 space-y-3">
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-1">
                은행명
              </label>
              <input
                type="text"
                value={bankName}
                onChange={(e) => setBankName(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="예: 국민은행"
              />
            </div>

            <div>
              <label className="block text-xs md:text-sm font-medium text-gray-700 mb-1">
                계좌번호
              </label>
              <input
                type="text"
                value={accountNumber}
                onChange={(e) => setAccountNumber(e.target.value)}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                placeholder="예: 123-456-789012"
              />
            </div>
          </div>

          <div>
            <label className={`block text-xs md:text-sm font-medium mb-1 ${canEditSalary ? "text-gray-700" : "text-gray-400"}`}>
              기본급
            </label>
            <input
              type="number"
              value={baseSalary}
              onChange={(e) => setBaseSalary(e.target.value)}
              disabled={!canEditSalary}
              className={`w-full px-3 py-2 text-sm border rounded-lg ${
                canEditSalary
                  ? "border-gray-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                  : "border-gray-200 bg-gray-100 text-gray-500 cursor-not-allowed"
              }`}
              placeholder="예: 3000000"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className={`block text-xs md:text-sm font-medium mb-1 ${canEditSalary ? "text-gray-700" : "text-gray-400"}`}>
                식대
              </label>
              <input
                type="number"
                value={mealAllowance}
                onChange={(e) => setMealAllowance(e.target.value)}
                disabled={!canEditSalary}
                className={`w-full px-3 py-2 text-sm border rounded-lg ${
                  canEditSalary
                    ? "border-gray-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    : "border-gray-200 bg-gray-100 text-gray-500 cursor-not-allowed"
                }`}
                placeholder="예: 100000"
              />
            </div>

            <div>
              <label className={`block text-xs md:text-sm font-medium mb-1 ${canEditSalary ? "text-gray-700" : "text-gray-400"}`}>
                자가운전보조금
              </label>
              <input
                type="number"
                value={transportationAllowance}
                onChange={(e) => setTransportationAllowance(e.target.value)}
                disabled={!canEditSalary}
                className={`w-full px-3 py-2 text-sm border rounded-lg ${
                  canEditSalary
                    ? "border-gray-300 bg-white focus:ring-2 focus:ring-blue-500 focus:border-blue-500"
                    : "border-gray-200 bg-gray-100 text-gray-500 cursor-not-allowed"
                }`}
                placeholder="예: 50000"
              />
            </div>
          </div>

          {/* 통상임금 (자동 계산) */}
          <div className="bg-blue-50 border border-blue-200 rounded-lg p-3">
            <div className="flex justify-between items-center">
              <div>
                <label className="block text-xs md:text-sm font-medium text-blue-800">
                  시간당 통상임금
                </label>
                <p className="text-xs text-blue-600 mt-0.5">
                  (기본급 + 식대 + 자가운전보조금) ÷ 209시간
                </p>
              </div>
              <div className="text-right">
                <span className="text-lg font-bold text-blue-800">
                  {ordinaryWage.toLocaleString()}
                </span>
                <span className="text-sm text-blue-600 ml-1">원</span>
              </div>
            </div>
          </div>

          <div className="flex gap-2 pt-3 border-t border-gray-200">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 px-3 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition text-sm"
            >
              취소
            </button>
            <button
              type="submit"
              className="flex-1 px-3 py-2 text-white rounded-lg hover:opacity-90 transition text-sm"
              style={{ backgroundColor: "var(--color-digiwood-green)" }}
            >
              저장
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
