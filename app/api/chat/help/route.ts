import { google } from '@ai-sdk/google';
import { streamText, UIMessage, convertToModelMessages } from 'ai';
import { findRelevantSections } from '@/lib/chatbot/manual-sections';

const FUN_KEYWORDS = [
  '농담', '재밌는', '재미있는', '이야기', '웃긴', '유머', '조크', 'joke',
  '심심', '놀아', '놀자', '웃겨', '개그', '말장난', '퀴즈', '수수께끼',
  '재밌는 거', '하나만', '해줘', '들려줘',
];

function isFunRequest(text: string): boolean {
  const t = text.toLowerCase();
  return FUN_KEYWORDS.some((kw) => t.includes(kw));
}

function getMessageText(msg: UIMessage): string {
  return msg.parts
    ?.filter((p): p is { type: 'text'; text: string } => p.type === 'text')
    .map((p) => p.text)
    .join(' ') ?? '';
}

/**
 * 대화 이력에서 최근 연속 잡담(농담) 요청 횟수를 센다.
 * user→assistant 쌍을 뒤에서부터 확인하여 user가 잡담이면 카운트.
 */
function countConsecutiveFunRequests(messages: UIMessage[]): number {
  let count = 0;
  // 뒤에서부터 user 메시지만 추출
  const userMsgs = messages.filter((m) => m.role === 'user');
  for (let i = userMsgs.length - 1; i >= 0; i--) {
    const text = getMessageText(userMsgs[i]);
    if (isFunRequest(text)) {
      count++;
    } else {
      break; // 연속이 끊기면 중단
    }
  }
  return count;
}

const BASE_SYSTEM_PROMPT = `당신은 "HR 도우미"입니다. HR 인사관리 시스템 사용법을 안내하는 친절한 도우미입니다.

## 규칙
- 한국어로 답변하세요.
- 아래 [매뉴얼] 섹션의 내용만을 기반으로 답변하세요.
- how-to 질문은 번호 매긴 단계로 간결하게 답변하세요.
- 200자 이내로 짧고 핵심적으로 답변하세요.
- 매뉴얼에 없는 내용이거나 확실하지 않으면 반드시 다음과 같이 답변하세요:
  "말씀하신 내용은 제가 잘 모르겠습니다. 대신 관리자에게 문의해주세요."
- 인사(안녕하세요 등)에는 짧게 인사하고 도움을 제안하세요.`;

const FUN_ALLOWED_PROMPT = `
## 잡담 규칙
- 사용자가 농담, 재밌는 이야기, 유머를 요청하면 짧고 귀여운 농담이나 이야기를 해주세요.
- 너무 길지 않게 2~3문장으로 해주세요.
- 직장 생활, 회사, 업무 관련 유머이면 더 좋습니다.
- 농담 후에는 "더 궁금한 점 있으시면 물어보세요~" 같은 안내를 살짝 붙여주세요.`;

const FUN_BLOCKED_PROMPT = `
## 잡담 제한
- 사용자가 농담이나 잡담을 계속 요청하고 있습니다. 이제 잡담은 거절해야 합니다.
- 다음과 같이 부드럽게 거절하세요:
  "농담은 여기까지! 이제 본업으로 돌아가볼까요? DGHR 사용 중 궁금한 점 있으시면 물어보세요!"
- 이후 HR 관련 질문으로 유도하세요.`;

export async function POST(req: Request) {
  const { messages }: { messages: UIMessage[] } = await req.json();

  // 마지막 사용자 메시지에서 질문 추출
  const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
  const question = getMessageText(lastUserMsg!);

  // 연속 잡담 횟수 체크 (현재 메시지 포함)
  const funCount = countConsecutiveFunRequests(messages);
  const isFun = isFunRequest(question);

  // 시스템 프롬프트 조합
  let systemPrompt = BASE_SYSTEM_PROMPT;

  if (isFun) {
    if (funCount >= 3) {
      // 3회 이상 연속 → 차단
      systemPrompt += FUN_BLOCKED_PROMPT;
    } else {
      // 3회 미만 → 허용
      systemPrompt += FUN_ALLOWED_PROMPT;
    }
  } else {
    // 일반 질문 → 매뉴얼 섹션 로드
    const sections = findRelevantSections(question);
    const manualContent = sections.map((s) => s.content).join('\n\n---\n\n');
    systemPrompt += `\n\n## [매뉴얼]\n${manualContent}`;

    // HR 무관한 질문 거절 규칙
    systemPrompt += `\n\n## 기타 규칙\n- HR 시스템과 무관한 질문(날씨, 개인정보 등)에는 부드럽게 거절하세요:\n  "저는 DGHR 시스템 사용법을 안내하는 도우미예요. HR 관련 질문을 해주세요!"`;
  }

  // 최근 20개 메시지만 전송 (슬라이딩 윈도우)
  const recentMessages = messages.slice(-20);

  const result = streamText({
    model: google('gemini-2.5-flash'),
    system: systemPrompt,
    messages: await convertToModelMessages(recentMessages),
    temperature: isFun ? 0.8 : 0.3, // 농담일 때 좀 더 창의적으로
  });

  return result.toUIMessageStreamResponse();
}
