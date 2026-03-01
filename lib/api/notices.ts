import { createClient } from "../supabase/client";
import type { Notice, NoticeInsert, NoticeUpdate } from "@/types/notice";

const supabase = createClient();

export async function getNotices(): Promise<Notice[]> {
  const { data, error } = await supabase
    .from("notices")
    .select(`
      *,
      employees!notices_author_id_fkey(name)
    `)
    .order("is_important", { ascending: false })
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data || []).map((notice) => ({
    ...notice,
    author_name: notice.employees?.name || "알 수 없음",
  }));
}

export async function getNoticeById(id: string): Promise<Notice | null> {
  const { data, error } = await supabase
    .from("notices")
    .select(`
      *,
      employees!notices_author_id_fkey(name)
    `)
    .eq("id", id)
    .single();

  if (error) throw error;

  return data
    ? {
        ...data,
        author_name: data.employees?.name || "알 수 없음",
      }
    : null;
}

export async function getRecentNotices(limit: number = 4): Promise<Notice[]> {
  const { data, error } = await supabase
    .from("notices")
    .select(`
      *,
      employees!notices_author_id_fkey(name)
    `)
    .order("is_important", { ascending: false })
    .order("created_at", { ascending: false })
    .limit(limit);

  if (error) throw error;

  return (data || []).map((notice) => ({
    ...notice,
    author_name: notice.employees?.name || "알 수 없음",
  }));
}

export async function createNotice(notice: NoticeInsert): Promise<Notice> {
  const { data, error } = await supabase
    .from("notices")
    .insert(notice)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function updateNotice(
  id: string,
  updates: NoticeUpdate
): Promise<Notice> {
  const { data, error } = await supabase
    .from("notices")
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) throw error;
  return data;
}

export async function deleteNotice(id: string): Promise<void> {
  const { error } = await supabase.from("notices").delete().eq("id", id);

  if (error) throw error;
}

export async function incrementViewCount(id: string): Promise<void> {
  const { error } = await supabase.rpc("increment_notice_view_count", {
    notice_id: id,
  });

  // RPC가 없으면 직접 업데이트
  if (error) {
    const { data: notice } = await supabase
      .from("notices")
      .select("view_count")
      .eq("id", id)
      .single();

    if (notice) {
      await supabase
        .from("notices")
        .update({ view_count: (notice.view_count || 0) + 1 })
        .eq("id", id);
    }
  }
}
