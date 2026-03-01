# DGHR 설정 가이드

이 문서는 DGHR 인사관리 시스템을 처음 설치하고 설정하는 과정을 안내합니다.

---

## 목차

1. [Supabase 프로젝트 생성](#1-supabase-프로젝트-생성)
2. [환경 변수 설정](#2-환경-변수-설정)
3. [DB 스키마 설명](#3-db-스키마-설명)
4. [초기 설정 (Setup Wizard)](#4-초기-설정-setup-wizard)
5. [관리자 계정 설정](#5-관리자-계정-설정)
6. [(선택) Google AI API Key 발급](#6-선택-google-ai-api-key-발급)
7. [(선택) Vercel 배포](#7-선택-vercel-배포)
8. [문제 해결 (FAQ)](#8-문제-해결-faq)

---

## 1. Supabase 프로젝트 생성

1. [Supabase](https://supabase.com)에 가입하고 로그인합니다.
2. **New Project** 버튼을 클릭합니다.
3. 프로젝트 정보를 입력합니다:
   - **Name**: 원하는 프로젝트 이름 (예: `my-hr-system`)
   - **Database Password**: 안전한 비밀번호 설정 (나중에 사용하지 않지만 기록해 두세요)
   - **Region**: 서비스 대상 지역에 가까운 리전 선택 (한국: `Northeast Asia (Tokyo)`)
4. 프로젝트 생성 후 **Settings > API** 에서 다음 값을 복사합니다:
   - **Project URL** (`NEXT_PUBLIC_SUPABASE_URL`)
   - **anon public** 키 (`NEXT_PUBLIC_SUPABASE_ANON_KEY`)
   - **service_role** 키 (`SUPABASE_SERVICE_ROLE_KEY`)

> **주의**: `service_role` 키는 절대 클라이언트(브라우저)에 노출하지 마세요. 서버 사이드에서만 사용됩니다.

---

## 2. 환경 변수 설정

### 자동 설정 (권장)

```bash
npm run setup
```

대화형 CLI가 실행되어 Supabase URL과 키를 입력받고 `.env.local` 파일을 자동 생성합니다.

### 수동 설정

`.env.example` 파일을 `.env.local`로 복사하고 값을 채웁니다:

```bash
cp .env.example .env.local
```

`.env.local` 파일을 열고 아래 값을 설정합니다:

```env
# 필수 - Supabase 연결 정보
NEXT_PUBLIC_SUPABASE_URL=https://your-project.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=eyJhbGciOi...your-anon-key
SUPABASE_SERVICE_ROLE_KEY=eyJhbGciOi...your-service-role-key

# 선택 - SlimeBot AI 챗봇 (없으면 챗봇 기능 비활성화)
GOOGLE_GENERATIVE_AI_API_KEY=AIzaSy...your-google-ai-key

# 선택 - 자동 퇴근 처리 스케줄러
CRON_SECRET=any-random-string-here
```

| 변수명 | 필수 | 설명 |
|--------|------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | O | Supabase 프로젝트 URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | O | Supabase anon (공개) 키 |
| `SUPABASE_SERVICE_ROLE_KEY` | O | Supabase service_role (비공개) 키 |
| `GOOGLE_GENERATIVE_AI_API_KEY` | X | Google Gemini AI API 키 |
| `CRON_SECRET` | X | Cron 작업 인증용 시크릿 |

---

## 3. DB 스키마 설명

Setup Wizard (`/setup`)가 자동으로 테이블을 생성합니다. 주요 테이블 구조는 다음과 같습니다:

### 핵심 테이블

| 테이블 | 설명 |
|--------|------|
| `employees` | 직원 정보 (이름, 부서, 직급, 급여 등) |
| `departments` | 부서/팀 정보 |
| `workplaces` | 작업장 (GPS 좌표, 출퇴근 허용 반경) |
| `attendance_records` | 출퇴근 기록 |
| `leave_requests` | 휴가 신청/승인 내역 |
| `leave_balances` | 직원별 잔여 휴가일수 |
| `overtime_requests` | 연장근로 신청/승인 |
| `tasks` | 업무 카드 (칸반 보드) |
| `announcements` | 공지사항 |

### KPI/평가 테이블

| 테이블 | 설명 |
|--------|------|
| `kpi_settings` | KPI 항목 설정 |
| `kpi_company_actuals` | 회사 KPI 실적 |
| `kpi_records` | 팀/개인 KPI 기록 |
| `evaluation_periods` | 평가 기간 설정 |
| `evaluation_items` | 평가 항목 |
| `self_evaluations` | 자기 평가 |
| `peer_evaluations` | 동료/관리자 평가 |

---

## 4. 초기 설정 (Setup Wizard)

개발 서버 실행 후 브라우저에서 `http://localhost:3000/setup`에 접속합니다.

Setup Wizard는 4단계로 구성됩니다:

### Step 1: DB 테이블 생성
- Supabase 연결을 확인하고 필요한 테이블을 자동 생성합니다.
- 이미 테이블이 존재하면 건너뜁니다.

### Step 2: 관리자 계정 생성
- 시스템 최초 관리자 (super_admin) 계정을 생성합니다.
- 이메일과 비밀번호를 입력합니다.

### Step 3: 작업장 설정
- 회사 위치의 GPS 좌표를 설정합니다.
- 출퇴근 허용 반경(미터)을 지정합니다.
- 지도에서 직접 위치를 선택할 수 있습니다.

### Step 4: 부서 설정
- 초기 부서를 생성합니다.
- 나중에 대시보드에서 추가/수정할 수 있습니다.

---

## 5. 관리자 계정 설정

Setup Wizard의 Step 2에서 생성한 관리자 계정으로 로그인합니다.

### 권한 체계

| 권한 | 접근 가능 메뉴 | 설명 |
|------|---------------|------|
| `super_admin` | 전체 | 시스템 전체 관리 (직원/부서/설정 등) |
| `manager` | 부서 관리 + 승인 | 소속 부서 직원 관리, 휴가/근태 승인 |
| `user` | 개인 기능 | 출퇴근, 휴가 신청, 업무 확인 |

### 관리자가 해야 할 초기 설정

1. **조직 관리** > 부서 생성 및 관리자 배정
2. **직원 관리** > 직원 등록 (또는 직원이 직접 가입)
3. **작업장 관리** > GPS 출퇴근 위치 설정
4. **KPI 설정** > 평가 항목 등록 (KPI 기능 사용 시)

---

## 6. (선택) Google AI API Key 발급

SlimeBot AI 챗봇 기능을 사용하려면 Google Gemini API 키가 필요합니다.

1. [Google AI Studio](https://aistudio.google.com/)에 접속합니다.
2. Google 계정으로 로그인합니다.
3. 좌측 메뉴에서 **Get API Key**를 클릭합니다.
4. **Create API Key** 버튼을 클릭합니다.
5. 생성된 API 키를 복사합니다.
6. `.env.local` 파일에 추가합니다:
   ```env
   GOOGLE_GENERATIVE_AI_API_KEY=AIzaSy...복사한키
   ```

> Google AI API는 무료 티어가 제공됩니다 (분당 요청 수 제한 있음).

---

## 7. (선택) Vercel 배포

### Vercel CLI 사용

```bash
# Vercel CLI 설치
npm i -g vercel

# 배포
vercel

# 프로덕션 배포
vercel --prod
```

### Vercel 대시보드 사용

1. [Vercel](https://vercel.com)에 로그인합니다.
2. **New Project** > GitHub 저장소를 연결합니다.
3. **Environment Variables**에 `.env.local`의 값을 모두 추가합니다.
4. **Deploy** 버튼을 클릭합니다.

### 커스텀 도메인 설정

1. Vercel 프로젝트 > **Settings** > **Domains**
2. 커스텀 도메인을 추가하고 DNS 설정을 따릅니다.

### 환경 변수 설정

Vercel 대시보드 > **Settings** > **Environment Variables**에 다음을 추가합니다:

| 변수명 | 환경 |
|--------|------|
| `NEXT_PUBLIC_SUPABASE_URL` | Production, Preview, Development |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Production, Preview, Development |
| `SUPABASE_SERVICE_ROLE_KEY` | Production, Preview, Development |
| `GOOGLE_GENERATIVE_AI_API_KEY` | Production (선택) |
| `CRON_SECRET` | Production (선택) |

---

## 8. 문제 해결 (FAQ)

### Q: `npm run dev` 실행 시 Supabase 연결 오류가 발생합니다

**A**: `.env.local` 파일이 프로젝트 루트에 있는지 확인하세요. 환경 변수 값이 올바른지 Supabase 대시보드에서 다시 확인하세요.

```bash
# .env.local 파일 존재 여부 확인
ls -la .env.local
```

### Q: Setup Wizard에서 테이블 생성이 실패합니다

**A**: `SUPABASE_SERVICE_ROLE_KEY`가 올바르게 설정되었는지 확인하세요. Service Role 키는 Supabase 대시보드 > **Settings** > **API** > **service_role** 에서 확인할 수 있습니다.

### Q: 로그인이 되지 않습니다

**A**: 다음을 확인하세요:
1. Setup Wizard에서 관리자 계정을 생성했는지 확인
2. `employees` 테이블에 해당 이메일의 레코드가 있는지 확인
3. 브라우저 쿠키를 삭제하고 다시 시도

### Q: GPS 출퇴근이 작동하지 않습니다

**A**: 다음을 확인하세요:
1. HTTPS 환경에서 접속하고 있는지 확인 (localhost는 예외)
2. 브라우저에서 위치 권한을 허용했는지 확인
3. 작업장 설정에서 GPS 좌표와 허용 반경이 올바른지 확인

### Q: SlimeBot 챗봇이 응답하지 않습니다

**A**: `GOOGLE_GENERATIVE_AI_API_KEY` 환경 변수가 설정되었는지 확인하세요. Google AI API 무료 티어의 요청 제한에 도달했을 수 있으므로 잠시 후 다시 시도하세요.

### Q: Vercel 배포 후 500 에러가 발생합니다

**A**: Vercel 대시보드에서 환경 변수가 모두 설정되었는지 확인하세요. 특히 `SUPABASE_SERVICE_ROLE_KEY`는 서버 사이드에서 필수입니다. 배포 로그에서 상세 에러를 확인할 수 있습니다.

### Q: 한국어가 깨져 보입니다

**A**: 브라우저 인코딩 설정을 확인하세요. 이 프로젝트는 UTF-8 인코딩을 사용합니다. 대부분의 최신 브라우저에서는 자동으로 올바르게 표시됩니다.
