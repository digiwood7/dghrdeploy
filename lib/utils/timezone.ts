/**
 * 한국 시간대(KST, UTC+9) 유틸리티 함수
 */

/**
 * 한국 시간대 기준으로 현재 날짜를 YYYY-MM-DD 형식으로 반환
 */
export function getKSTDateString(date: Date = new Date()): string {
  // UTC 시간에 9시간을 더해서 한국 시간으로 변환
  const kstOffset = 9 * 60; // 9시간을 분으로 변환
  const utcTime = date.getTime() + date.getTimezoneOffset() * 60000;
  const kstTime = new Date(utcTime + kstOffset * 60000);

  const year = kstTime.getFullYear();
  const month = String(kstTime.getMonth() + 1).padStart(2, "0");
  const day = String(kstTime.getDate()).padStart(2, "0");

  return `${year}-${month}-${day}`;
}

/**
 * 한국 시간대 기준으로 현재 시간을 HH:MM:SS 형식으로 반환
 */
export function getKSTTimeString(date: Date = new Date()): string {
  // UTC 시간에 9시간을 더해서 한국 시간으로 변환
  const kstOffset = 9 * 60; // 9시간을 분으로 변환
  const utcTime = date.getTime() + date.getTimezoneOffset() * 60000;
  const kstTime = new Date(utcTime + kstOffset * 60000);

  const hours = String(kstTime.getHours()).padStart(2, "0");
  const minutes = String(kstTime.getMinutes()).padStart(2, "0");
  const seconds = String(kstTime.getSeconds()).padStart(2, "0");

  return `${hours}:${minutes}:${seconds}`;
}

/**
 * 한국 시간대 기준으로 Date 객체 반환
 */
export function getKSTDate(date: Date = new Date()): Date {
  const kstOffset = 9 * 60; // 9시간을 분으로 변환
  const utcTime = date.getTime() + date.getTimezoneOffset() * 60000;
  return new Date(utcTime + kstOffset * 60000);
}

/**
 * 어제 날짜를 한국 시간대 기준으로 YYYY-MM-DD 형식으로 반환
 */
export function getKSTYesterdayString(): string {
  const today = new Date();
  const yesterday = new Date(today.getTime() - 24 * 60 * 60 * 1000);
  return getKSTDateString(yesterday);
}

/**
 * 한국 시간대 기준으로 현재 시간을 HH:MM 형식으로 반환 (초 제외)
 */
export function getKSTTimeStringShort(date: Date = new Date()): string {
  const kstOffset = 9 * 60;
  const utcTime = date.getTime() + date.getTimezoneOffset() * 60000;
  const kstTime = new Date(utcTime + kstOffset * 60000);

  const hours = String(kstTime.getHours()).padStart(2, "0");
  const minutes = String(kstTime.getMinutes()).padStart(2, "0");

  return `${hours}:${minutes}`;
}
