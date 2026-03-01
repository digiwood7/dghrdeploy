import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isManagerOrAbove } from "@/lib/api/auth";

// 공지사항 목록 조회
export async function GET() {
  try {
    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("notices")
      .select(
        `
        *,
        employees!notices_author_id_fkey(name)
      `
      )
      .order("is_important", { ascending: false })
      .order("created_at", { ascending: false });

    if (error) throw error;

    const notices = (data || []).map((notice) => ({
      ...notice,
      author_name: notice.employees?.name || "알 수 없음",
    }));

    return NextResponse.json({ notices }, { status: 200 });
  } catch (error) {
    console.error("공지사항 목록 조회 실패:", error);
    return NextResponse.json(
      { error: "공지사항 목록을 불러오는데 실패했습니다." },
      { status: 500 }
    );
  }
}

// 공지사항 작성
export async function POST(request: NextRequest) {
  try {
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isManagerOrAbove(user.role)) return forbiddenResponse("공지사항 작성 권한이 없습니다.");

    const supabase = createServiceClient();
    const body = await request.json();
    const { title, content, is_important } = body;

    if (!title || !content) {
      return NextResponse.json(
        { error: "제목과 내용을 입력해주세요." },
        { status: 400 }
      );
    }

    const { data, error } = await supabase
      .from("notices")
      .insert({
        title,
        content,
        author_id: user.employeeId,
        is_important: is_important || false,
      })
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ notice: data }, { status: 201 });
  } catch (error) {
    console.error("공지사항 작성 실패:", error);
    return NextResponse.json(
      { error: "공지사항 작성에 실패했습니다." },
      { status: 500 }
    );
  }
}
