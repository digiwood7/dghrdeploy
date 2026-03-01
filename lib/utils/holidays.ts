/**
 * 한국 공휴일 조회 유틸리티
 * 한국천문연구원 특일정보 API 사용
 */

// 공휴일 캐시 (메모리)
const holidayCache = new Map<string, Set<string>>();
// 공휴일 이름 캐시 (API에서 가져온 이름 포함)
const holidayNameCache = new Map<string, Map<string, string>>();

/**
 * 한국천문연구원 공휴일 API 응답 타입
 */
interface HolidayAPIResponse {
  response: {
    body: {
      items: {
        item: Array<{
          locdate: number; // YYYYMMDD 형식
          dateName: string;
          isHoliday: string; // "Y" or "N"
        }> | {
          locdate: number;
          dateName: string;
          isHoliday: string;
        };
      };
      totalCount: number;
    };
  };
}

/**
 * 공공데이터포털 API 키 (환경변수에서 가져오기)
 * 없으면 기본 공휴일 목록 사용
 */
const API_KEY = process.env.NEXT_PUBLIC_HOLIDAY_API_KEY || '';

/**
 * 기본 공휴일 목록 (API 사용 불가시 대체용)
 * 2025-2027년 주요 공휴일 (날짜 -> 이름)
 */
const DEFAULT_HOLIDAYS_WITH_NAMES: Record<number, Record<string, string>> = {
  2025: {
    '2025-01-01': '신정',
    '2025-01-28': '설날',
    '2025-01-29': '설날',
    '2025-01-30': '설날',
    '2025-03-01': '삼일절',
    '2025-03-03': '대체공휴일',
    '2025-05-05': '어린이날',
    '2025-05-06': '대체공휴일',
    '2025-05-24': '부처님오신날',
    '2025-06-06': '현충일',
    '2025-08-15': '광복절',
    '2025-10-03': '개천절',
    '2025-10-05': '추석',
    '2025-10-06': '추석',
    '2025-10-07': '추석',
    '2025-10-08': '추석',
    '2025-10-09': '한글날',
    '2025-12-25': '크리스마스',
  },
  2026: {
    '2026-01-01': '신정',
    '2026-02-16': '설날',
    '2026-02-17': '설날',
    '2026-02-18': '설날',
    '2026-03-01': '삼일절',
    '2026-03-02': '대체공휴일(삼일절)',
    '2026-05-05': '어린이날',
    '2026-05-13': '부처님오신날',
    '2026-06-06': '현충일',
    '2026-06-08': '대체공휴일(현충일)',
    '2026-08-15': '광복절',
    '2026-08-17': '대체공휴일(광복절)',
    '2026-09-24': '추석',
    '2026-09-25': '추석',
    '2026-09-26': '추석',
    '2026-09-28': '대체공휴일(추석)',
    '2026-10-03': '개천절',
    '2026-10-05': '대체공휴일(개천절)',
    '2026-10-09': '한글날',
    '2026-12-25': '크리스마스',
  },
  2027: {
    '2027-01-01': '신정',
    '2027-02-06': '설날',
    '2027-02-07': '설날',
    '2027-02-08': '설날',
    '2027-02-09': '대체공휴일(설날)',
    '2027-02-10': '대체공휴일(설날)',
    '2027-03-01': '삼일절',
    '2027-05-03': '부처님오신날',
    '2027-05-05': '어린이날',
    '2027-06-06': '현충일',
    '2027-06-07': '대체공휴일(현충일)',
    '2027-08-15': '광복절',
    '2027-08-16': '대체공휴일(광복절)',
    '2027-09-14': '추석',
    '2027-09-15': '추석',
    '2027-09-16': '추석',
    '2027-10-03': '개천절',
    '2027-10-04': '대체공휴일(개천절)',
    '2027-10-09': '한글날',
    '2027-10-11': '대체공휴일(한글날)',
    '2027-12-25': '크리스마스',
    '2027-12-27': '대체공휴일(크리스마스)',
  },
};

/**
 * 기본 공휴일 목록 (날짜만)
 */
const DEFAULT_HOLIDAYS: Record<number, string[]> = Object.fromEntries(
  Object.entries(DEFAULT_HOLIDAYS_WITH_NAMES).map(([year, holidays]) => [
    year,
    Object.keys(holidays),
  ])
) as Record<number, string[]>;

/**
 * 한국천문연구원 API로 공휴일 조회 (날짜 + 이름)
 */
async function fetchHolidaysFromAPI(year: number): Promise<{ dates: string[]; names: Map<string, string> }> {
  if (!API_KEY) {
    console.warn('공휴일 API 키가 없습니다. 기본 공휴일 목록을 사용합니다.');
    const fallbackNames = DEFAULT_HOLIDAYS_WITH_NAMES[year] || {};
    return { dates: DEFAULT_HOLIDAYS[year] || [], names: new Map(Object.entries(fallbackNames)) };
  }

  try {
    const dates: string[] = [];
    const names = new Map<string, string>();

    // 월별로 12번 요청 (API 제약)
    for (let month = 1; month <= 12; month++) {
      const monthStr = String(month).padStart(2, '0');
      const url = `https://apis.data.go.kr/B090041/openapi/service/SpcdeInfoService/getRestDeInfo?solYear=${year}&solMonth=${monthStr}&ServiceKey=${API_KEY}&_type=json`;

      const response = await fetch(url);
      if (!response.ok) {
        throw new Error(`API 요청 실패: ${response.status}`);
      }

      const data: HolidayAPIResponse = await response.json();

      // API 응답 파싱
      if (data.response?.body?.items?.item) {
        const items = Array.isArray(data.response.body.items.item)
          ? data.response.body.items.item
          : [data.response.body.items.item];

        items.forEach((item) => {
          if (item.isHoliday === 'Y') {
            // YYYYMMDD → YYYY-MM-DD
            const dateStr = String(item.locdate);
            const formatted = `${dateStr.slice(0, 4)}-${dateStr.slice(4, 6)}-${dateStr.slice(6, 8)}`;
            dates.push(formatted);
            names.set(formatted, item.dateName);
          }
        });
      }
    }

    return { dates, names };
  } catch (error) {
    console.error(`공휴일 API 조회 실패 (${year}):`, error);
    // API 실패시 기본 목록 사용
    const fallbackNames = DEFAULT_HOLIDAYS_WITH_NAMES[year] || {};
    return { dates: DEFAULT_HOLIDAYS[year] || [], names: new Map(Object.entries(fallbackNames)) };
  }
}

/**
 * 특정 연도의 공휴일 목록 가져오기 (캐싱 적용)
 */
export async function getHolidays(year: number): Promise<Set<string>> {
  const cacheKey = String(year);

  // 캐시에 있으면 반환
  if (holidayCache.has(cacheKey)) {
    return holidayCache.get(cacheKey)!;
  }

  // API 또는 기본 목록에서 가져오기
  // 서버 사이드에서만 API 호출 (클라이언트에서는 기본 목록 사용)
  if (typeof window === 'undefined' && API_KEY) {
    const { dates, names } = await fetchHolidaysFromAPI(year);
    const holidaySet = new Set(dates);
    holidayCache.set(cacheKey, holidaySet);
    holidayNameCache.set(cacheKey, names);
    return holidaySet;
  } else {
    const holidays = DEFAULT_HOLIDAYS[year] || [];
    const holidaySet = new Set(holidays);
    holidayCache.set(cacheKey, holidaySet);
    return holidaySet;
  }
}

/**
 * 특정 날짜가 공휴일인지 확인
 */
export async function isHoliday(date: Date | string): Promise<boolean> {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const year = dateObj.getFullYear();
  const dateStr = dateObj.toISOString().split('T')[0]; // YYYY-MM-DD

  const holidays = await getHolidays(year);
  return holidays.has(dateStr);
}

/**
 * 특정 날짜가 주말인지 확인
 */
export function isWeekend(date: Date | string): boolean {
  const dateObj = typeof date === 'string' ? new Date(date) : date;
  const day = dateObj.getDay();
  return day === 0 || day === 6; // 일요일(0) 또는 토요일(6)
}

/**
 * 특정 날짜가 주말 또는 공휴일인지 확인
 */
export async function isWeekendOrHoliday(date: Date | string): Promise<boolean> {
  if (isWeekend(date)) return true;
  return await isHoliday(date);
}

/**
 * 특정 연도의 공휴일 이름 맵 가져오기 (날짜 -> 이름)
 * API에서 가져온 캐시가 있으면 우선 사용 (대체공휴일 포함)
 */
export async function getHolidayNames(year: number): Promise<Map<string, string>> {
  const cacheKey = String(year);

  // API 캐시가 없으면 getHolidays 호출로 캐시 생성 시도
  if (!holidayNameCache.has(cacheKey)) {
    await getHolidays(year);
  }

  // API에서 가져온 이름 캐시가 있으면 사용
  if (holidayNameCache.has(cacheKey)) {
    return holidayNameCache.get(cacheKey)!;
  }

  // 없으면 기본 목록 사용
  const holidayNames = DEFAULT_HOLIDAYS_WITH_NAMES[year] || {};
  return new Map(Object.entries(holidayNames));
}

