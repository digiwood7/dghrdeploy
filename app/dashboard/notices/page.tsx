"use client";

import { useState, useEffect } from "react";
import {
  Megaphone,
  Plus,
  Search,
  Eye,
  Calendar,
  User,
  Star,
  Edit2,
  Trash2,
  X,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";

type Notice = {
  id: string;
  title: string;
  content: string;
  author_id: string;
  author_name: string;
  is_important: boolean;
  view_count: number;
  created_at: string;
  updated_at: string;
};

type UserInfo = {
  id: string | null;
  name: string | null;
  role: "user" | "manager" | "super_admin" | null;
};

export default function NoticesPage() {
  const [notices, setNotices] = useState<Notice[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [currentUser, setCurrentUser] = useState<UserInfo>({
    id: null,
    name: null,
    role: null,
  });
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedNotice, setSelectedNotice] = useState<Notice | null>(null);
  const [isDetailModalOpen, setIsDetailModalOpen] = useState(false);
  const [isWriteModalOpen, setIsWriteModalOpen] = useState(false);
  const [isEditMode, setIsEditMode] = useState(false);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const [noticeToDelete, setNoticeToDelete] = useState<Notice | null>(null);

  const ITEMS_PER_PAGE = 10;

  // 현재 사용자 정보 로드
  useEffect(() => {
    const fetchCurrentUser = async () => {
      try {
        const response = await fetch("/api/current-user");
        const data = await response.json();
        console.log("현재 사용자 정보:", data);
        setCurrentUser(data);
      } catch (error) {
        console.error("사용자 정보를 불러오는데 실패했습니다:", error);
      }
    };

    fetchCurrentUser();
  }, []);

  // 공지사항 목록 로드
  const fetchNotices = async () => {
    try {
      setIsLoading(true);
      const response = await fetch("/api/notices");
      const data = await response.json();
      if (!data.error) {
        setNotices(data.notices);
      }
    } catch (error) {
      console.error("공지사항 목록 조회 실패:", error);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    fetchNotices();
  }, []);

  // 관리자 권한 확인
  const isAdmin =
    currentUser.role === "manager" || currentUser.role === "super_admin";

  // 검색 필터링
  const filteredNotices = notices.filter(
    (notice) =>
      notice.title.toLowerCase().includes(searchTerm.toLowerCase()) ||
      notice.content.toLowerCase().includes(searchTerm.toLowerCase()) ||
      notice.author_name.toLowerCase().includes(searchTerm.toLowerCase())
  );

  // 페이지네이션
  const totalPages = Math.ceil(filteredNotices.length / ITEMS_PER_PAGE);
  const paginatedNotices = filteredNotices.slice(
    (currentPage - 1) * ITEMS_PER_PAGE,
    currentPage * ITEMS_PER_PAGE
  );

  // 날짜 포맷
  const formatDate = (dateString: string) => {
    const date = new Date(dateString);
    return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(
      2,
      "0"
    )}-${String(date.getDate()).padStart(2, "0")}`;
  };

  // 상세 보기
  const handleViewDetail = async (notice: Notice) => {
    try {
      const response = await fetch(`/api/notices/${notice.id}`);
      const data = await response.json();
      if (!data.error) {
        setSelectedNotice(data.notice);
        setIsDetailModalOpen(true);
      }
    } catch (error) {
      console.error("공지사항 상세 조회 실패:", error);
    }
  };

  // 수정 모달 열기
  const handleEdit = (notice: Notice) => {
    setSelectedNotice(notice);
    setIsEditMode(true);
    setIsWriteModalOpen(true);
    setIsDetailModalOpen(false);
  };

  // 삭제 확인 모달 열기
  const handleDeleteConfirm = (notice: Notice) => {
    setNoticeToDelete(notice);
    setIsDeleteModalOpen(true);
    setIsDetailModalOpen(false);
  };

  // 삭제 실행
  const handleDelete = async () => {
    if (!noticeToDelete) return;

    try {
      const response = await fetch(`/api/notices/${noticeToDelete.id}`, {
        method: "DELETE",
      });
      const data = await response.json();

      if (!data.error) {
        fetchNotices();
        setIsDeleteModalOpen(false);
        setNoticeToDelete(null);
      } else {
        alert(data.error);
      }
    } catch (error) {
      console.error("공지사항 삭제 실패:", error);
      alert("공지사항 삭제에 실패했습니다.");
    }
  };

  // 글쓰기 모달 열기
  const handleOpenWriteModal = () => {
    setSelectedNotice(null);
    setIsEditMode(false);
    setIsWriteModalOpen(true);
  };

  return (
    <div className="w-full h-full p-4 md:p-8 pt-16 md:pt-8">
      <div className="max-w-6xl mx-auto space-y-4 md:space-y-6">
        {/* 헤더 */}
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h1 className="text-xl md:text-2xl font-bold text-gray-800 flex items-center gap-2">
              <Megaphone size={24} />
              공지사항
            </h1>
            <p className="text-sm md:text-base text-gray-600 mt-1">
              전사 공지사항을 확인하세요
            </p>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            {/* 검색 */}
            <div className="relative">
              <Search
                size={18}
                className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400"
              />
              <input
                type="text"
                placeholder="검색..."
                value={searchTerm}
                onChange={(e) => {
                  setSearchTerm(e.target.value);
                  setCurrentPage(1);
                }}
                className="pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-full sm:w-64"
              />
            </div>

            {/* 글쓰기 버튼 (관리자만) */}
            {isAdmin && (
              <button
                onClick={handleOpenWriteModal}
                className="flex items-center justify-center gap-2 px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium"
              >
                <Plus size={18} />
                글쓰기
              </button>
            )}
          </div>
        </div>

        {/* 게시판 테이블 */}
        <div className="bg-white rounded-xl shadow-sm border border-gray-100 overflow-hidden">
          {isLoading ? (
            <div className="flex items-center justify-center py-16">
              <div className="text-base text-gray-500">로딩 중...</div>
            </div>
          ) : paginatedNotices.length === 0 ? (
            <div className="flex items-center justify-center py-16">
              <div className="text-base text-gray-500">
                {searchTerm
                  ? "검색 결과가 없습니다."
                  : "등록된 공지사항이 없습니다."}
              </div>
            </div>
          ) : (
            <>
              {/* 데스크톱 테이블 */}
              <div className="hidden md:block overflow-x-auto">
                <table className="w-full">
                  <thead className="bg-gray-50 border-b border-gray-200">
                    <tr>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700 w-16">
                        번호
                      </th>
                      <th className="text-left py-3 px-4 text-sm font-semibold text-gray-700">
                        제목
                      </th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700 w-28">
                        작성자
                      </th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700 w-28">
                        작성일
                      </th>
                      <th className="text-center py-3 px-4 text-sm font-semibold text-gray-700 w-20">
                        조회수
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {paginatedNotices.map((notice, index) => (
                      <tr
                        key={notice.id}
                        onClick={() => handleViewDetail(notice)}
                        className={`border-b border-gray-100 hover:bg-gray-50 transition cursor-pointer ${
                          notice.is_important ? "bg-yellow-50" : ""
                        }`}
                      >
                        <td className="text-center py-3 px-4 text-sm text-gray-600">
                          {notice.is_important ? (
                            <Star
                              size={16}
                              className="inline text-yellow-500 fill-yellow-500"
                            />
                          ) : (
                            filteredNotices.length -
                            ((currentPage - 1) * ITEMS_PER_PAGE + index)
                          )}
                        </td>
                        <td className="py-3 px-4">
                          <div className="flex items-center gap-2">
                            {notice.is_important && (
                              <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded">
                                중요
                              </span>
                            )}
                            <span className="text-base text-gray-800">
                              {notice.title}
                            </span>
                          </div>
                        </td>
                        <td className="text-center py-3 px-4 text-sm text-gray-600">
                          {notice.author_name}
                        </td>
                        <td className="text-center py-3 px-4 text-sm text-gray-600">
                          {formatDate(notice.created_at)}
                        </td>
                        <td className="text-center py-3 px-4 text-sm text-gray-600">
                          {notice.view_count}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* 모바일 카드 */}
              <div className="md:hidden divide-y divide-gray-100">
                {paginatedNotices.map((notice) => (
                  <div
                    key={notice.id}
                    onClick={() => handleViewDetail(notice)}
                    className={`p-4 cursor-pointer hover:bg-gray-50 transition ${
                      notice.is_important ? "bg-yellow-50" : ""
                    }`}
                  >
                    <div className="flex items-start gap-2 mb-2">
                      {notice.is_important && (
                        <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded flex-shrink-0">
                          중요
                        </span>
                      )}
                      <span className="text-base font-medium text-gray-800 line-clamp-2">
                        {notice.title}
                      </span>
                    </div>
                    <div className="flex items-center gap-3 text-sm text-gray-500">
                      <span className="flex items-center gap-1">
                        <User size={14} />
                        {notice.author_name}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar size={14} />
                        {formatDate(notice.created_at)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Eye size={14} />
                        {notice.view_count}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* 페이지네이션 */}
        {totalPages > 1 && (
          <div className="flex justify-center items-center gap-2">
            <button
              onClick={() => setCurrentPage((prev) => Math.max(prev - 1, 1))}
              disabled={currentPage === 1}
              className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronLeft size={20} />
            </button>

            {Array.from({ length: totalPages }, (_, i) => i + 1).map((page) => (
              <button
                key={page}
                onClick={() => setCurrentPage(page)}
                className={`w-10 h-10 rounded-lg font-medium transition ${
                  currentPage === page
                    ? "bg-blue-600 text-white"
                    : "hover:bg-gray-100 text-gray-700"
                }`}
              >
                {page}
              </button>
            ))}

            <button
              onClick={() =>
                setCurrentPage((prev) => Math.min(prev + 1, totalPages))
              }
              disabled={currentPage === totalPages}
              className="p-2 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
            >
              <ChevronRight size={20} />
            </button>
          </div>
        )}
      </div>

      {/* 상세 보기 모달 */}
      {isDetailModalOpen && selectedNotice && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
            {/* 모달 헤더 */}
            <div className="p-4 md:p-6 border-b border-gray-200 flex items-start justify-between">
              <div className="flex-1 pr-4">
                <div className="flex items-center gap-2 mb-2">
                  {selectedNotice.is_important && (
                    <span className="px-2 py-0.5 bg-red-100 text-red-700 text-xs font-bold rounded">
                      중요
                    </span>
                  )}
                  <h2 className="text-lg md:text-xl font-bold text-gray-800">
                    {selectedNotice.title}
                  </h2>
                </div>
                <div className="flex flex-wrap items-center gap-3 text-sm text-gray-500">
                  <span className="flex items-center gap-1">
                    <User size={14} />
                    {selectedNotice.author_name}
                  </span>
                  <span className="flex items-center gap-1">
                    <Calendar size={14} />
                    {formatDate(selectedNotice.created_at)}
                  </span>
                  <span className="flex items-center gap-1">
                    <Eye size={14} />
                    {selectedNotice.view_count}
                  </span>
                </div>
              </div>
              <button
                onClick={() => setIsDetailModalOpen(false)}
                className="p-2 hover:bg-gray-100 rounded-lg transition"
              >
                <X size={20} />
              </button>
            </div>

            {/* 모달 본문 */}
            <div className="p-4 md:p-6 flex-1 overflow-y-auto">
              <div className="prose prose-sm md:prose-base max-w-none whitespace-pre-wrap text-gray-700">
                {selectedNotice.content}
              </div>
            </div>

            {/* 모달 푸터 (관리자만) */}
            {isAdmin && (
              <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
                <button
                  onClick={() => handleEdit(selectedNotice)}
                  className="flex items-center gap-2 px-4 py-2 text-blue-600 border border-blue-600 rounded-lg hover:bg-blue-50 transition font-medium"
                >
                  <Edit2 size={16} />
                  수정
                </button>
                <button
                  onClick={() => handleDeleteConfirm(selectedNotice)}
                  className="flex items-center gap-2 px-4 py-2 text-red-600 border border-red-600 rounded-lg hover:bg-red-50 transition font-medium"
                >
                  <Trash2 size={16} />
                  삭제
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* 글쓰기/수정 모달 */}
      {isWriteModalOpen && (
        <WriteModal
          isOpen={isWriteModalOpen}
          onClose={() => {
            setIsWriteModalOpen(false);
            setSelectedNotice(null);
            setIsEditMode(false);
          }}
          onSuccess={() => {
            setIsWriteModalOpen(false);
            setSelectedNotice(null);
            setIsEditMode(false);
            fetchNotices();
          }}
          notice={isEditMode ? selectedNotice : null}
          isEditMode={isEditMode}
        />
      )}

      {/* 삭제 확인 모달 */}
      {isDeleteModalOpen && noticeToDelete && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-white rounded-xl shadow-lg w-full max-w-sm p-6">
            <h3 className="text-lg font-bold text-gray-800 mb-2">
              공지사항 삭제
            </h3>
            <p className="text-gray-600 mb-6">
              &apos;{noticeToDelete.title}&apos;을(를) 삭제하시겠습니까?
            </p>
            <div className="flex gap-3">
              <button
                onClick={() => {
                  setIsDeleteModalOpen(false);
                  setNoticeToDelete(null);
                }}
                className="flex-1 px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-medium"
              >
                취소
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition font-medium"
              >
                삭제
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

// 글쓰기/수정 모달 컴포넌트
function WriteModal({
  isOpen,
  onClose,
  onSuccess,
  notice,
  isEditMode,
}: {
  isOpen: boolean;
  onClose: () => void;
  onSuccess: () => void;
  notice: Notice | null;
  isEditMode: boolean;
}) {
  const [title, setTitle] = useState(notice?.title || "");
  const [content, setContent] = useState(notice?.content || "");
  const [isImportant, setIsImportant] = useState(notice?.is_important || false);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (notice) {
      setTitle(notice.title);
      setContent(notice.content);
      setIsImportant(notice.is_important);
    } else {
      setTitle("");
      setContent("");
      setIsImportant(false);
    }
  }, [notice]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();

    if (!title.trim() || !content.trim()) {
      alert("제목과 내용을 입력해주세요.");
      return;
    }

    setIsSubmitting(true);

    try {
      const url = isEditMode ? `/api/notices/${notice?.id}` : "/api/notices";
      const method = isEditMode ? "PUT" : "POST";

      const response = await fetch(url, {
        method,
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          title: title.trim(),
          content: content.trim(),
          is_important: isImportant,
        }),
      });

      const data = await response.json();

      if (data.error) {
        alert(data.error);
      } else {
        onSuccess();
      }
    } catch (error) {
      console.error("공지사항 저장 실패:", error);
      alert("공지사항 저장에 실패했습니다.");
    } finally {
      setIsSubmitting(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-xl shadow-lg w-full max-w-2xl max-h-[90vh] overflow-hidden flex flex-col">
        {/* 모달 헤더 */}
        <div className="p-4 md:p-6 border-b border-gray-200 flex items-center justify-between">
          <h2 className="text-lg md:text-xl font-bold text-gray-800">
            {isEditMode ? "공지사항 수정" : "공지사항 작성"}
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-gray-100 rounded-lg transition"
          >
            <X size={20} />
          </button>
        </div>

        {/* 모달 본문 */}
        <form onSubmit={handleSubmit} className="flex flex-col flex-1 overflow-hidden">
          <div className="p-4 md:p-6 flex-1 overflow-y-auto space-y-4">
            {/* 중요 공지 체크박스 */}
            <label className="flex items-center gap-2 cursor-pointer">
              <input
                type="checkbox"
                checked={isImportant}
                onChange={(e) => setIsImportant(e.target.checked)}
                className="w-4 h-4 text-blue-600 rounded focus:ring-blue-500"
              />
              <span className="text-sm font-medium text-gray-700">
                중요 공지로 등록
              </span>
            </label>

            {/* 제목 */}
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">
                제목
              </label>
              <input
                type="text"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="제목을 입력하세요"
                className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
                maxLength={200}
              />
            </div>

            {/* 내용 */}
            <div className="flex-1">
              <label className="block text-sm font-medium text-gray-700 mb-1">
                내용
              </label>
              <textarea
                value={content}
                onChange={(e) => setContent(e.target.value)}
                placeholder="내용을 입력하세요"
                className="w-full px-4 py-3 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 min-h-[300px] resize-none"
              />
            </div>
          </div>

          {/* 모달 푸터 */}
          <div className="p-4 border-t border-gray-200 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 border border-gray-300 text-gray-700 rounded-lg hover:bg-gray-50 transition font-medium"
            >
              취소
            </button>
            <button
              type="submit"
              disabled={isSubmitting}
              className="px-4 py-2 bg-blue-600 text-white rounded-lg hover:bg-blue-700 transition font-medium disabled:opacity-50 disabled:cursor-not-allowed"
            >
              {isSubmitting ? "저장 중..." : isEditMode ? "수정" : "등록"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
