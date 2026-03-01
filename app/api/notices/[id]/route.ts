import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isManagerOrAbove } from "@/lib/api/auth";

// 공지사항 상세 조회
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const supabase = createServiceClient();

    const { data, error } = await supabase
      .from("notices")
      .select(
        `
        *,
        employees!notices_author_id_fkey(name)
      `
      )
      .eq("id", id)
      .single();

    if (error) throw error;

    if (!data) {
      return NextResponse.json(
        { error: "공지사항을 찾을 수 없습니다." },
        { status: 404 }
      );
    }

    // 조회수 증가
    await supabase
      .from("notices")
      .update({ view_count: (data.view_count || 0) + 1 })
      .eq("id", id);

    const notice = {
      ...data,
      author_name: data.employees?.name || "알 수 없음",
    };

    return NextResponse.json({ notice }, { status: 200 });
  } catch (error) {
    console.error("공지사항 상세 조회 실패:", error);
    return NextResponse.json(
      { error: "공지사항을 불러오는데 실패했습니다." },
      { status: 500 }
    );
  }
}

// 공지사항 수정
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isManagerOrAbove(user.role)) return forbiddenResponse("공지사항 수정 권한이 없습니다.");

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
      .update({
        title,
        content,
        is_important: is_important || false,
      })
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ notice: data }, { status: 200 });
  } catch (error) {
    console.error("공지사항 수정 실패:", error);
    return NextResponse.json(
      { error: "공지사항 수정에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 공지사항 삭제
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isManagerOrAbove(user.role)) return forbiddenResponse("공지사항 삭제 권한이 없습니다.");

    const supabase = createServiceClient();
    const { error } = await supabase.from("notices").delete().eq("id", id);

    if (error) throw error;

    return NextResponse.json(
      { message: "공지사항이 삭제되었습니다." },
      { status: 200 }
    );
  } catch (error) {
    console.error("공지사항 삭제 실패:", error);
    return NextResponse.json(
      { error: "공지사항 삭제에 실패했습니다." },
      { status: 500 }
    );
  }
}
