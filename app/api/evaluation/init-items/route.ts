import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { verifySuperAdmin } from "@/lib/auth/verify";

// 기본 평가 항목 데이터
const commonItems = [
  { name: "긍정적 태도", desc: "업무 수행 시 긍정적 사고를 유지하며 적극적인가?" },
  { name: "솔선수범", desc: "궂은일을 마다하지 않고 동료에게 모범이 되는가?" },
  { name: "자기 관리", desc: "건강 관리 및 개인 사유(지각/조퇴)로 업무 지장이 없는가?" },
  { name: "업무 확장성", desc: "새로운 업무나 기술을 배우려는 노력을 하는가?" },
  { name: "규정 준수", desc: "회사의 방침을 이해하고 보안/안전 규정을 준수하는가?" },
  { name: "조직 기여", desc: "회사 전체의 이익을 고려하여 업무를 진행하는가?" },
  { name: "업무 효율성", desc: "우선순위를 설정하여 시간을 효율적으로 관리하는가?" },
  { name: "책임감", desc: "맡은 업무를 끝까지 완수하며 결과에 책임을 지는가?" },
];

const teamItemsMap: Record<string, Array<{ name: string; desc: string }>> = {
  생산: [
    { name: "다기능 숙련도", desc: "주 장비 외 타 공정(포장, 샌딩, 조립 등) 지원 가능 수준" },
    { name: "품질 관리", desc: "불량을 최소화하기 위한 노력 및 업무 이행 정확도" },
    { name: "납기 준수", desc: "할당된 생산 목표량 달성 및 납기 지연 방지 노력" },
    { name: "현장 5S 활동", desc: "작업 종료 후 공구 정리, 청소, 작업장 환경 개선" },
    { name: "장비 유지보수", desc: "기계 점검 시트 작성 및 이상 징후 사전 보고" },
    { name: "안전 수칙", desc: "보호구 착용 및 안전 가이드라인 절대 준수" },
  ],
  디자인: [
    { name: "의도 파악 능력", desc: "클라이언트/지시자의 의도를 정확히 파악하여 수정 최소화" },
    { name: "마감 준수", desc: "디자인 시안 제출 및 발주 마감 기한 엄수" },
    { name: "산출물 무결성", desc: "오탈자, 해상도 깨짐, 데이터 오류 없는 파일 생성" },
    { name: "제안 주도성", desc: "시키는 것 외에 새로운 레퍼런스나 아이디어 선제안" },
    { name: "자산 관리", desc: "폴더링 규칙 준수 및 원본 데이터 백업 철저" },
    { name: "트렌드 적용", desc: "최신 디자인 트렌드를 파악하고 업무에 적용하려는 시도" },
  ],
  관리: [
    { name: "포장 불량방지", desc: "제품별 완충재 사용 및 포장 매뉴얼을 준수하여 파손 방지" },
    { name: "출고 정확성", desc: "주문서와 송장, 실물 대조를 철저히 하여 오배송/누락 방지" },
    { name: "출고 마감 준수", desc: "택배 집하 마감 시간 내 당일 발주 건 처리 완료율" },
    { name: "재고 관리 정확도", desc: "실재고와 전산 재고(MES)의 일치 여부 및 입출고 기록" },
    { name: "CS 응대 품질", desc: "고객의 불만이나 문의에 대해 신속하고 정확하게 응대하는가?" },
    { name: "클레임 해결 능력", desc: "반품/교환 이슈 발생 시 규정에 따른 신속한 후속 조치" },
  ],
  공통: [
    { name: "다기능 숙련도", desc: "주 업무 외 타 공정(포장, 샌딩, 조립 등) 지원 가능 수준" },
    { name: "품질 관리", desc: "불량을 최소화하기 위한 노력 및 업무 이행 정확도" },
    { name: "현장 5S 활동", desc: "작업 종료 후 공구 정리, 청소, 작업장 환경 개선" },
    { name: "문제 해결 능력", desc: "문제 발생 시 규정에 따르거나, 창의적으로 해결하기 위해 노력하는가?" },
    { name: "제안 주도성", desc: "시키는 것 외에 새로운 방법이나 개선 아이디어 선제안" },
    { name: "안전 수칙", desc: "보호구 착용 및 안전 가이드라인 절대 준수" },
  ],
};

const peerItems = [
  { name: "상호 존중", desc: "동료의 의견을 경청하고 존중하는 태도를 보이는가?" },
  { name: "의사소통", desc: "업무 요청이나 피드백 시 명확하고 예의 바르게 소통하는가?" },
  { name: "신뢰성", desc: "약속한 기한과 품질을 지켜 믿고 맡길 수 있는가?" },
  { name: "정보 공유", desc: "업무 노하우나 이슈를 팀원들과 투명하게 공유하는가?" },
  { name: "문제해결 지원", desc: "동료가 어려움에 처했을 때 기꺼이 도와주는가?" },
  { name: "팀 분위기", desc: "팀의 긍정적인 분위기를 조성하는 데 기여하는가?" },
];

// 평가 항목 초기화 (총괄책임자 전용)
export async function POST(request: NextRequest) {
  const user = await verifySuperAdmin();

  if (!user) {
    return NextResponse.json({ error: "권한이 없습니다" }, { status: 403 });
  }

  try {
    const body = await request.json();
    const { period_id } = body;

    if (!period_id) {
      return NextResponse.json({ error: "period_id가 필요합니다" }, { status: 400 });
    }

    // Service Role 클라이언트 사용 (RLS 우회 - 권한은 이미 verifySuperAdmin에서 확인됨)
    const supabase = createServiceClient();

    // 1. 기존 항목이 있는지 확인
    const { data: existingItems } = await supabase
      .from("evaluation_items")
      .select("id")
      .eq("period_id", period_id)
      .limit(1);

    if (existingItems && existingItems.length > 0) {
      return NextResponse.json({ error: "이미 평가 항목이 존재합니다" }, { status: 400 });
    }

    // 2. 공통 항목 추가 (모든 직원 공통)
    const commonInserts = commonItems.map((item, idx) => ({
      period_id,
      category: "common",
      department_id: null,
      evaluation_type: null,
      item_name: item.name,
      item_description: item.desc,
      max_score: 5,
      sort_order: idx + 1,
    }));

    // 3. 평가 유형별 항목 추가 (생산, 디자인, 관리, 공통)
    const evaluationTypes = ["생산", "디자인", "관리", "공통"];
    const typeInserts: Array<{
      period_id: string;
      category: string;
      department_id: null;
      evaluation_type: string;
      item_name: string;
      item_description: string;
      max_score: number;
      sort_order: number;
    }> = [];

    evaluationTypes.forEach((evalType) => {
      if (teamItemsMap[evalType]) {
        teamItemsMap[evalType].forEach((item, idx) => {
          typeInserts.push({
            period_id,
            category: "type",
            department_id: null,
            evaluation_type: evalType,
            item_name: item.name,
            item_description: item.desc,
            max_score: 5,
            sort_order: 9 + idx, // 공통 8개 다음
          });
        });
      }
    });

    // 4. 다면평가 항목 추가
    const peerInserts = peerItems.map((item, idx) => ({
      period_id,
      category: "peer",
      department_id: null,
      evaluation_type: null,
      item_name: item.name,
      item_description: item.desc,
      max_score: 5,
      sort_order: idx + 1,
    }));

    // 5. 모든 항목 삽입 (team 카테고리 제거됨)
    const allInserts = [...commonInserts, ...typeInserts, ...peerInserts];

    const { error: insertError } = await supabase.from("evaluation_items").insert(allInserts);

    if (insertError) {
      console.error("평가 항목 삽입 오류:", insertError);
      return NextResponse.json({ error: insertError.message }, { status: 500 });
    }

    return NextResponse.json({
      success: true,
      message: `${allInserts.length}개의 평가 항목이 생성되었습니다.`,
      counts: {
        common: commonInserts.length,
        type: typeInserts.length,
        peer: peerInserts.length,
      },
    });
  } catch (error) {
    console.error("평가 항목 초기화 오류:", error);
    return NextResponse.json({ error: "서버 오류가 발생했습니다" }, { status: 500 });
  }
}
