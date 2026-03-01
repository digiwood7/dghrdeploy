"use client";

import { useState, useEffect } from "react";
import { X, Check, XCircle } from "lucide-react";
import type { OvertimeRequest } from "@/types/overtime";

interface OvertimeApprovalModalProps {
  request: OvertimeRequest;
  employeeName: string;
  onClose: () => void;
  onApprove: (requestId: string) => Promise<void>;
  onReject: (requestId: string, reason: string) => Promise<void>;
}

export default function OvertimeApprovalModal({
  request,
  employeeName,
  onClose,
  onApprove,
  onReject,
}: OvertimeApprovalModalProps) {
  const [mode, setMode] = useState<"select" | "reject">("select");
  const [rejectionReason, setRejectionReason] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // 모달 열릴 때 배경 스크롤 방지
  useEffect(() => {
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = "unset";
    };
  }, []);

  const handleApprove = async () => {
    setIsLoading(true);
    try {
      await onApprove(request.id);
      onClose();
    } catch (error) {
      console.error("승인 실패:", error);
      alert("승인에 실패했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  const handleReject = async () => {
    if (!rejectionReason.trim()) {
      alert("반려 사유를 입력해주세요.");
      return;
    }

    setIsLoading(true);
    try {
      await onReject(request.id, rejectionReason.trim());
      onClose();
    } catch (error) {
      console.error("반려 실패:", error);
      alert("반려에 실패했습니다.");
    } finally {
      setIsLoading(false);
    }
  };

  // 시간을 HH:MM 형식으로 포맷
  const formatTime = (time: string) => {
    return time.substring(0, 5);
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4 overflow-hidden">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-sm">
        {/* 헤더 */}
        <div className="flex items-center justify-between px-4 py-3 border-b border-gray-200">
          <h2 className="text-lg font-bold text-gray-800">연장근로 승인 요청</h2>
          <button
            onClick={onClose}
            className="p-1 hover:bg-gray-100 rounded transition"
            disabled={isLoading}
          >
            <X size={18} className="text-gray-600" />
          </button>
        </div>

        {/* 신청 정보 */}
        <div className="px-4 py-3 bg-gray-50 border-b border-gray-200">
          <div className="space-y-1 text-sm">
            <div className="flex justify-between">
              <span className="text-gray-500">신청자</span>
              <span className="font-medium text-gray-800">{employeeName}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">날짜</span>
              <span className="font-medium text-gray-800">{request.date}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">시간</span>
              <span className="font-medium text-gray-800">
                {formatTime(request.start_time)} ~ {formatTime(request.end_time)}
              </span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">연장근로 시간</span>
              <span className="font-medium text-blue-600">{request.hours}시간</span>
            </div>
            <div className="flex justify-between">
              <span className="text-gray-500">사유</span>
              <span className="font-medium text-gray-800 text-right max-w-[200px] truncate">
                {request.reason}
              </span>
            </div>
          </div>
        </div>

        {/* 승인/반려 선택 */}
        {mode === "select" && (
          <div className="p-4 space-y-3">
            <button
              onClick={handleApprove}
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-blue-500 text-white rounded-lg hover:bg-blue-600 transition disabled:opacity-50"
            >
              <Check size={18} />
              <span className="font-medium">승인</span>
            </button>
            <button
              onClick={() => setMode("reject")}
              disabled={isLoading}
              className="w-full flex items-center justify-center gap-2 px-4 py-3 bg-red-500 text-white rounded-lg hover:bg-red-600 transition disabled:opacity-50"
            >
              <XCircle size={18} />
              <span className="font-medium">반려</span>
            </button>
          </div>
        )}

        {/* 반려 사유 입력 */}
        {mode === "reject" && (
          <div className="p-4 space-y-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                반려 사유 <span className="text-red-500">*</span>
              </label>
              <textarea
                value={rejectionReason}
                onChange={(e) => setRejectionReason(e.target.value)}
                rows={3}
                className="w-full px-3 py-2 text-sm border border-gray-300 rounded-lg focus:ring-2 focus:ring-red-500 focus:border-red-500"
                placeholder="반려 사유를 입력해주세요"
                autoFocus
              />
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => {
                  setMode("select");
                  setRejectionReason("");
                }}
                disabled={isLoading}
                className="flex-1 px-3 py-2 text-sm border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition disabled:opacity-50"
              >
                취소
              </button>
              <button
                onClick={handleReject}
                disabled={isLoading || !rejectionReason.trim()}
                className="flex-1 px-3 py-2 text-sm bg-red-500 text-white rounded-lg hover:bg-red-600 transition disabled:opacity-50"
              >
                {isLoading ? "처리중..." : "반려 확정"}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
