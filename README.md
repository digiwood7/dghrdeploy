# DGHR - 오픈소스 인사관리 시스템

Next.js 기반의 중소기업용 인사관리(HR) 시스템입니다.

## 주요 기능

| 기능 | 설명 |
|------|------|
| 대시보드 | 근무/휴가/KPI 현황 한눈에 확인 |
| 공지사항 | 전사 공지 게시판 |
| 작업장 관리 | GPS 좌표 기반 출퇴근 위치 설정 |
| 조직 관리 | 부서/팀 생성 및 관리자 배정 |
| 직원 관리 | 직원 등록, 급여/계약 정보 관리 |
| 휴가 관리 | 연차/반차/병가 신청 및 승인 |
| 근태 관리 | 모바일 GPS 출퇴근 + 연장근로 관리 |
| 업무관리 | 부서별 업무 카드 (드래그앤드롭) |
| KPI 평가 | 회사/팀/개인 3단계 KPI 평가 |
| 인사평가 | 자기/동료/관리자 평가 시스템 |

## 기술 스택

- **Frontend**: Next.js 16 + React 19 + TypeScript + Tailwind CSS
- **Database**: Supabase (PostgreSQL)
- **Auth**: Cookie 기반 세션 인증
- **AI**: Google Gemini (SlimeBot 챗봇, 선택사항)

## Quick Start

### 1. 저장소 클론
```bash
git clone https://github.com/digiwood7/dghrdeploy.git
cd dghrdeploy
```

### 2. 의존성 설치
```bash
npm install
```

### 3. 환경 설정
```bash
npm run setup
```
대화형 CLI가 Supabase 연결 정보를 입력받아 `.env.local` 파일을 생성합니다.

### 4. 개발 서버 실행
```bash
npm run dev
```

### 5. 초기 설정
브라우저에서 `http://localhost:3000/setup` 으로 접속하여:
1. DB 테이블 생성
2. 관리자 계정 생성
3. 작업장 설정
4. 부서 설정

설정 완료 후 로그인 페이지로 이동합니다.

## 상세 설정 가이드

[SETUP.md](./SETUP.md)를 참고하세요.

## 권한 체계

| 권한 | 설명 |
|------|------|
| super_admin | 전체 시스템 관리 |
| manager | 부서 단위 관리 + 승인 |
| user | 일반 직원 |

## 라이선스

MIT License - [LICENSE](./LICENSE)
