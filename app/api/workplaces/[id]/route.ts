import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isSuperAdmin } from "@/lib/api/auth";

// 작업장 수정
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isSuperAdmin(user.role)) return forbiddenResponse("작업장 수정 권한이 없습니다.");

    const supabase = createServiceClient();
    const body = await request.json();

    const { data, error } = await supabase
      .from("work_places")
      .update(body)
      .eq("id", id)
      .select()
      .single();

    if (error) throw error;

    return NextResponse.json({ workplace: data });
  } catch (error) {
    console.error("작업장 수정 실패:", error);
    return NextResponse.json(
      { error: "작업장 수정에 실패했습니다." },
      { status: 500 }
    );
  }
}

// 작업장 삭제
export async function DELETE(
  request: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isSuperAdmin(user.role)) return forbiddenResponse("작업장 삭제 권한이 없습니다.");

    const supabase = createServiceClient();
    const { error } = await supabase.from("work_places").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ message: "작업장이 삭제되었습니다." });
  } catch (error) {
    console.error("작업장 삭제 실패:", error);
    return NextResponse.json(
      { error: "작업장 삭제에 실패했습니다." },
      { status: 500 }
    );
  }
}
