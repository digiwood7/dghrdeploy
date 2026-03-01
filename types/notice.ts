export type Notice = {
  id: string;
  title: string;
  content: string;
  author_id: string;
  is_important: boolean;
  view_count: number;
  created_at: string;
  updated_at: string;
  // 조인된 데이터
  author_name?: string;
};

export type NoticeInsert = {
  title: string;
  content: string;
  author_id: string;
  is_important?: boolean;
};

export type NoticeUpdate = {
  title?: string;
  content?: string;
  is_important?: boolean;
};
