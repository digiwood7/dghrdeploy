/**
 * 월급날 및 연장근로 마감일 계산 유틸리티
 */

import { isWeekendOrHoliday } from './holidays';

/**
 * 날짜를 하루 전으로 이동
 */
function subtractDay(date: Date): Date {
  const newDate = new Date(date);
  newDate.setDate(newDate.getDate() - 1);
  return newDate;
}

/**
 * 날짜를 하루 후로 이동
 */
function addDay(date: Date): Date {
  const newDate = new Date(date);
  newDate.setDate(newDate.getDate() + 1);
  return newDate;
}

/**
 * Date 객체를 YYYY-MM-DD 문자열로 변환
 */
function formatDate(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
}

/**
 * 해당 월의 월급날 계산
 *
 * 규칙:
 * 1. 기본 월급날은 매월 25일
 * 2. 25일이 주말 또는 공휴일이면 그 이전의 평일
 *
 * @param year 연도
 * @param month 월 (1-12)
 * @returns 월급날 (Date 객체)
 */
export async function getPayday(year: number, month: number): Promise<Date> {
  // 기본 월급날: 25일
  let payday = new Date(year, month - 1, 25);

  // 주말 또는 공휴일이면 이전 평일로 이동
  while (await isWeekendOrHoliday(payday)) {
    payday = subtractDay(payday);
  }

  return payday;
}

/**
 * 해당 월의 연장근로 마감일 계산
 *
 * 규칙:
 * - 연장근로 마감일 = 월급날 - 1일
 *
 * @param year 연도
 * @param month 월 (1-12)
 * @returns 연장근로 마감일 (Date 객체)
 */
export async function getOvertimeClosingDate(year: number, month: number): Promise<Date> {
  const payday = await getPayday(year, month);
  return subtractDay(payday);
}

/**
 * 해당 월의 연장근로 집계 기간 계산
 *
 * 집계 기간 = 이전달 연장근로 마감일 + 1일 ~ 이번달 연장근로 마감일
 *
 * 예시:
 * - 2026년 1월 집계
 *   - 이전달(12월) 마감일: 12/24
 *   - 이번달(1월) 마감일: 1/23
 *   - 집계 기간: 12/25 ~ 1/23
 *
 * @param year 연도
 * @param month 월 (1-12)
 * @returns { startDate, endDate } YYYY-MM-DD 형식
 */
export async function getOvertimePeriod(
  year: number,
  month: number
): Promise<{ startDate: string; endDate: string; payday: string }> {
  // 이번달 마감일
  const currentClosingDate = await getOvertimeClosingDate(year, month);

  // 이전달 마감일 (월이 1월이면 작년 12월)
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  const prevClosingDate = await getOvertimeClosingDate(prevYear, prevMonth);

  // 집계 시작일 = 이전달 마감일 + 1일
  const startDate = addDay(prevClosingDate);

  // 월급날
  const payday = await getPayday(year, month);

  return {
    startDate: formatDate(startDate),
    endDate: formatDate(currentClosingDate),
    payday: formatDate(payday),
  };
}

/**
 * 특정 날짜가 어느 월급 주기에 속하는지 계산
 *
 * @param dateStr YYYY-MM-DD 형식
 * @returns { year, month } 해당 날짜가 속한 월급 연월
 */
export async function getPayrollMonth(dateStr: string): Promise<{ year: number; month: number }> {
  const date = new Date(dateStr);
  const year = date.getFullYear();
  const month = date.getMonth() + 1;

  // 현재 월의 집계 기간 확인
  const currentPeriod = await getOvertimePeriod(year, month);

  // 현재 월 집계 기간에 포함되면 현재 월
  if (dateStr >= currentPeriod.startDate && dateStr <= currentPeriod.endDate) {
    return { year, month };
  }

  // 포함되지 않으면 다음달 확인
  const nextYear = month === 12 ? year + 1 : year;
  const nextMonth = month === 12 ? 1 : month + 1;
  const nextPeriod = await getOvertimePeriod(nextYear, nextMonth);

  if (dateStr >= nextPeriod.startDate && dateStr <= nextPeriod.endDate) {
    return { year: nextYear, month: nextMonth };
  }

  // 둘 다 아니면 이전달 확인
  const prevYear = month === 1 ? year - 1 : year;
  const prevMonth = month === 1 ? 12 : month - 1;
  return { year: prevYear, month: prevMonth };
}

/**
 * 현재 KST 날짜 가져오기 (YYYY-MM-DD)
 */
export function getCurrentKSTDate(): string {
  const now = new Date();
  const kstOffset = 9 * 60; // KST = UTC+9
  const utcTime = now.getTime() + now.getTimezoneOffset() * 60000;
  const kstTime = new Date(utcTime + kstOffset * 60000);
  return formatDate(kstTime);
}

/**
 * 현재 KST 시간 가져오기 (HH:MM)
 */
export function getCurrentKSTTime(): string {
  const now = new Date();
  const kstOffset = 9 * 60;
  const utcTime = now.getTime() + now.getTimezoneOffset() * 60000;
  const kstTime = new Date(utcTime + kstOffset * 60000);
  return kstTime.toTimeString().substring(0, 5);
}
