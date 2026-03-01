/**
 * 인사평가 관련 공통 유틸리티 함수
 */

// 부서명 → 평가유형 매핑
export function mapDepartmentToEvaluationType(departmentName: string): string {
  if (departmentName.includes("생산")) return "생산";
  if (departmentName.includes("디자인")) return "디자인";
  if (departmentName.includes("관리")) return "관리";
  return "공통"; // 매칭 안되면 공통 유형 사용
}

// Supabase departments 타입 (배열 또는 단일 객체)
export type DepartmentData =
  | { id: string; name: string }
  | { id: string; name: string }[]
  | null;

// departments 데이터에서 단일 객체 추출
export function extractDepartment(deptData: DepartmentData): {
  id: string | null;
  name: string | null;
} {
  if (!deptData) return { id: null, name: null };
  const dept = Array.isArray(deptData) ? deptData[0] : deptData;
  return {
    id: dept?.id || null,
    name: dept?.name || null,
  };
}
