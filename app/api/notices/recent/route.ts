import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

// 대시보드용 최근 공지사항 조회
export async function GET() {
  try {
    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("notices")
      .select(
        `
        id,
        title,
        is_important,
        created_at
      `
      )
      .order("is_important", { ascending: false })
      .order("created_at", { ascending: false })
      .limit(4);

    if (error) throw error;

    // 3일 이내 작성된 공지사항은 NEW 표시
    const threeDaysAgo = new Date();
    threeDaysAgo.setDate(threeDaysAgo.getDate() - 3);

    const notices = (data || []).map((notice) => ({
      id: notice.id,
      title: notice.title,
      date: notice.created_at.split("T")[0],
      isNew: new Date(notice.created_at) > threeDaysAgo,
      isImportant: notice.is_important,
    }));

    return NextResponse.json({ notices }, { status: 200 });
  } catch (error) {
    console.error("최근 공지사항 조회 실패:", error);
    return NextResponse.json(
      { error: "최근 공지사항을 불러오는데 실패했습니다.", notices: [] },
      { status: 500 }
    );
  }
}
