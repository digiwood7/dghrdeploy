import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { getAuthUser, unauthorizedResponse, forbiddenResponse, isSuperAdmin } from "@/lib/api/auth";

export async function PUT(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isSuperAdmin(user.role)) return forbiddenResponse();

    const supabase = createServiceClient();

    const body = await request.json();
    const { data, error } = await supabase.from("kpi_settings").update(body).eq("id", id).select().single();
    if (error) throw error;

    return NextResponse.json({ setting: data });
  } catch (error) {
    console.error("KPI 설정 수정 실패:", error);
    return NextResponse.json({ error: "KPI 설정 수정에 실패했습니다." }, { status: 500 });
  }
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await params;
    const user = await getAuthUser();
    if (!user) return unauthorizedResponse();
    if (!isSuperAdmin(user.role)) return forbiddenResponse();

    const supabase = createServiceClient();
    const { error } = await supabase.from("kpi_settings").delete().eq("id", id);
    if (error) throw error;

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("KPI 설정 삭제 실패:", error);
    return NextResponse.json({ error: "KPI 설정 삭제에 실패했습니다." }, { status: 500 });
  }
}
