// 평가 기간
export type EvaluationPeriod = {
  id: string;
  year: number;
  title: string;
  start_date: string;
  end_date: string;
  is_active: boolean;
  created_at: string;
  updated_at: string;
};

// 평가 항목
export type EvaluationItem = {
  id: string;
  period_id: string;
  category: 'common' | 'type' | 'peer';
  department_id: string | null;
  evaluation_type: string | null; // 생산, 디자인, 관리, 공통
  item_name: string;
  item_description: string;
  max_score: number;
  sort_order: number;
  created_at: string;
};

// 본인/평가자 평가
export type SelfEvaluation = {
  id: string;
  period_id: string;
  employee_id: string;
  item_id: string;
  self_score: number | null;
  manager_score: number | null;
  created_at: string;
  updated_at: string;
};

// 다면 평가 (동료 평가)
export type PeerEvaluation = {
  id: string;
  period_id: string;
  evaluator_id: string;  // 평가하는 사람
  evaluatee_id: string;  // 평가받는 사람
  item_id: string;
  score: number | null;
  created_at: string;
  updated_at: string;
};

// 평가 완료 상태
export type EvaluationStatus = {
  id: string;
  period_id: string;
  employee_id: string;
  self_eval_completed: boolean;
  peer_eval_completed: boolean;
  manager_eval_completed: boolean;
  final_comment: string | null;
  manager_comment: string | null;
  created_at: string;
  updated_at: string;
};

// API 응답용 확장 타입
export type EvaluationItemWithScore = EvaluationItem & {
  self_score?: number | null;
  manager_score?: number | null;
};

export type PeerEvaluationWithDetails = PeerEvaluation & {
  evaluatee_name?: string;
  item_name?: string;
  item_description?: string;
};

// 팀원 정보
export type TeamMember = {
  id: string;
  name: string;
  position: string;
  department_id: string;
};
