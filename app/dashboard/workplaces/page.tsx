"use client";

import { useState, useEffect } from "react";
import { Trash2, Plus } from "lucide-react";
import WorkplaceModal from "@/components/WorkplaceModal";
import type { Workplace } from "@/types/workplace";
import {
  getWorkplaces,
  createWorkplace,
  updateWorkplace,
  deleteWorkplace,
  deleteWorkplaces,
} from "@/lib/api/client";

export default function WorkplacesPage() {
  const [workplaces, setWorkplaces] = useState<Workplace[]>([]);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedWorkplace, setSelectedWorkplace] = useState<Workplace | null>(
    null
  );
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [userRole, setUserRole] = useState<string | null>(null);

  // 현재 사용자 권한 조회
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const response = await fetch("/api/current-user");
        const data = await response.json();
        setUserRole(data.role);
      } catch (error) {
        console.error("사용자 정보 조회 실패:", error);
      }
    };
    fetchCurrentUser();
  }, []);

  // 초기 데이터 로드
  useEffect(() => {
    loadWorkplaces();
  }, []);

  const loadWorkplaces = async () => {
    try {
      setLoading(true);
      const data = await getWorkplaces();
      setWorkplaces(data);
    } catch (error) {
      console.error("작업장 목록을 불러오는데 실패했습니다:", error);
      alert("작업장 목록을 불러오는데 실패했습니다.");
    } finally {
      setLoading(false);
    }
  };

  const handleDelete = async (id: string) => {
    if (confirm("정말 삭제하시겠습니까?")) {
      try {
        await deleteWorkplace(id);
        setWorkplaces(workplaces.filter((w) => w.id !== id));
      } catch (error) {
        console.error("삭제 실패:", error);
        alert("삭제에 실패했습니다.");
      }
    }
  };

  const handleBulkDelete = async () => {
    if (selectedIds.length === 0) {
      alert("삭제할 항목을 선택해주세요.");
      return;
    }
    if (confirm(`선택한 ${selectedIds.length}개 항목을 삭제하시겠습니까?`)) {
      try {
        await deleteWorkplaces(selectedIds);
        setWorkplaces(workplaces.filter((w) => !selectedIds.includes(w.id)));
        setSelectedIds([]);
      } catch (error) {
        console.error("일괄 삭제 실패:", error);
        alert("삭제에 실패했습니다.");
      }
    }
  };

  const handleCheckboxChange = (id: string) => {
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((i) => i !== id) : [...prev, id]
    );
  };

  const handleSelectAll = () => {
    if (selectedIds.length === workplaces.length) {
      setSelectedIds([]);
    } else {
      setSelectedIds(workplaces.map((w) => w.id));
    }
  };

  const handleSave = async (workplace: Omit<Workplace, "id">) => {
    try {
      if (selectedWorkplace) {
        // 수정
        const updated = await updateWorkplace(selectedWorkplace.id, workplace);
        setWorkplaces(
          workplaces.map((w) => (w.id === selectedWorkplace.id ? updated : w))
        );
      } else {
        // 추가
        const created = await createWorkplace(workplace);
        setWorkplaces([created, ...workplaces]);
      }
      setIsModalOpen(false);
      setSelectedWorkplace(null);
    } catch (error) {
      console.error("저장 실패:", error);
      alert("저장에 실패했습니다.");
    }
  };

  return (
    <div className="w-full h-full p-4 md:p-8 pt-16 md:pt-8">
      <div className="max-w-7xl mx-auto space-y-4 md:space-y-8">
        {/* 헤더 */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
          <div className="flex-1">
            <h1 className="text-lg md:text-2xl font-bold text-gray-800">출퇴근 장소 관리</h1>
            <p className="text-sm md:text-base text-gray-600 mt-1">
              출퇴근 인증 수단으로 좌표와 WiFi를 설정할 수 있습니다. 설정한
              출퇴근 장소는 관리 &gt; 조직에서 각 조직별로 배정할 수 있습니다.
            </p>
          </div>
          {userRole === "super_admin" && (
            <button
              onClick={() => {
                setSelectedWorkplace(null);
                setIsModalOpen(true);
              }}
              className="flex items-center justify-center gap-2 px-3 md:px-4 py-2 text-white rounded-lg hover:opacity-90 transition text-sm md:text-base flex-shrink-0"
              style={{ backgroundColor: "var(--color-digiwood-green)" }}
            >
              <Plus size={18} />
              <span className="font-medium">출퇴근 장소 추가하기</span>
            </button>
          )}
        </div>

        {/* 테이블 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[800px]">
              <thead>
                <tr className="border-b border-gray-200 bg-gray-50">
                  {userRole === "super_admin" && (
                    <th className="py-2 md:py-3 px-2 md:px-4 text-left">
                      <input
                        type="checkbox"
                        checked={
                          selectedIds.length === workplaces.length &&
                          workplaces.length > 0
                        }
                        onChange={handleSelectAll}
                        className="w-4 h-4 cursor-pointer"
                      />
                    </th>
                  )}
                  <th className="py-2 md:py-3 px-2 md:px-4 text-left text-sm font-semibold text-gray-700 whitespace-nowrap">
                    출퇴근 장소
                  </th>
                  <th className="py-2 md:py-3 px-2 md:px-4 text-left text-sm font-semibold text-gray-700 whitespace-nowrap">
                    근무지 주소
                  </th>
                  <th className="py-2 md:py-3 px-2 md:px-4 text-left text-sm font-semibold text-gray-700 whitespace-nowrap">
                    좌표
                  </th>
                  <th className="py-2 md:py-3 px-2 md:px-4 text-left text-sm font-semibold text-gray-700 whitespace-nowrap">
                    WiFi
                  </th>
                  <th className="py-2 md:py-3 px-2 md:px-4 text-left text-sm font-semibold text-gray-700 whitespace-nowrap">
                    메모
                  </th>
                  {userRole === "super_admin" && (
                    <th className="py-2 md:py-3 px-2 md:px-4 text-center text-sm font-semibold text-gray-700 whitespace-nowrap">
                      작업
                    </th>
                  )}
                </tr>
              </thead>
              <tbody>
                {loading ? (
                  <tr>
                    <td colSpan={userRole === "super_admin" ? 7 : 5} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                      로딩 중...
                    </td>
                  </tr>
                ) : workplaces.length === 0 ? (
                  <tr>
                    <td colSpan={userRole === "super_admin" ? 7 : 5} className="py-8 md:py-12 text-center text-sm md:text-base text-gray-500">
                      등록된 작업장이 없습니다.
                    </td>
                  </tr>
                ) : (
                  workplaces.map((workplace) => (
                    <tr
                      key={workplace.id}
                      className="border-b border-gray-100 hover:bg-gray-50 transition"
                    >
                      {userRole === "super_admin" && (
                        <td className="py-2 md:py-3 px-2 md:px-4">
                          <input
                            type="checkbox"
                            checked={selectedIds.includes(workplace.id)}
                            onChange={() => handleCheckboxChange(workplace.id)}
                            className="w-4 h-4 cursor-pointer"
                          />
                        </td>
                      )}
                      <td className="py-2 md:py-3 px-2 md:px-4">
                        {userRole === "super_admin" ? (
                          <button
                            onClick={() => {
                              setSelectedWorkplace(workplace);
                              setIsModalOpen(true);
                            }}
                            className="text-sm font-medium text-blue-600 hover:text-blue-800 hover:underline whitespace-nowrap"
                          >
                            {workplace.name}
                          </button>
                        ) : (
                          <span className="text-sm font-medium text-gray-800 whitespace-nowrap">
                            {workplace.name}
                          </span>
                        )}
                      </td>
                      <td className="py-2 md:py-3 px-2 md:px-4 text-sm text-gray-700">
                        {workplace.address}
                      </td>
                      <td className="py-2 md:py-3 px-2 md:px-4 text-sm text-gray-600 whitespace-nowrap">
                        ({workplace.latitude.toFixed(5)},{" "}
                        {workplace.longitude.toFixed(5)}) [{workplace.radius_meter}m]
                      </td>
                      <td className="py-2 md:py-3 px-2 md:px-4 text-sm text-gray-600">-</td>
                      <td className="py-2 md:py-3 px-2 md:px-4 text-sm text-gray-600">
                        -
                      </td>
                      {userRole === "super_admin" && (
                        <td className="py-2 md:py-3 px-2 md:px-4 text-center">
                          <button
                            onClick={() => handleDelete(workplace.id)}
                            className="p-1.5 text-red-600 hover:bg-red-50 rounded transition"
                            title="삭제"
                          >
                            <Trash2 size={16} />
                          </button>
                        </td>
                      )}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>

          {/* 하단 일괄 삭제 버튼 */}
          {userRole === "super_admin" && selectedIds.length > 0 && (
            <div className="p-4 border-t border-gray-200 bg-gray-50">
              <button
                onClick={handleBulkDelete}
                className="flex items-center gap-2 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
              >
                <Trash2 size={16} />
                <span className="text-sm font-medium">
                  선택 항목 삭제 ({selectedIds.length}개)
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {/* 모달 */}
      {isModalOpen && (
        <WorkplaceModal
          workplace={selectedWorkplace}
          onClose={() => {
            setIsModalOpen(false);
            setSelectedWorkplace(null);
          }}
          onSave={handleSave}
        />
      )}
    </div>
  );
}
