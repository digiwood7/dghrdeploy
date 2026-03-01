/**
 * 근무시간 계산 유틸리티 함수
 */

/**
 * 시간 문자열을 분 단위로 변환
 * @param timeStr "HH:MM:SS" 또는 "HH:MM" 형식
 * @returns 분 단위 숫자
 */
function timeToMinutes(timeStr: string): number {
  const parts = timeStr.split(":");
  const hours = parseInt(parts[0], 10);
  const minutes = parseInt(parts[1], 10);
  return hours * 60 + minutes;
}

/**
 * 분 단위를 시간 단위로 변환
 * @param minutes 분 단위 숫자
 * @returns 시간 단위 숫자 (소수점 2자리)
 */
function minutesToHours(minutes: number): number {
  return Math.round((minutes / 60) * 100) / 100;
}

/**
 * work_hours 계산
 * - work_start_time 기준으로 계산
 * - 실제 출근 시간이 더 빠르거나 늦어도 work_start_time 기준
 * - 휴게시간 차감
 *
 * @param clockIn 실제 출근 시간 (HH:MM:SS)
 * @param clockOut 실제 퇴근 시간 (HH:MM:SS)
 * @param workStartTime 출근 기준 시간 (HH:MM:SS)
 * @param breakStartTime 휴게 시작 시간 (HH:MM:SS)
 * @param breakEndTime 휴게 종료 시간 (HH:MM:SS)
 * @returns 실 근무시간 (시간 단위, 소수점 2자리)
 */
export function calculateWorkHours(
  clockIn: string,
  clockOut: string,
  workStartTime: string,
  breakStartTime: string,
  breakEndTime: string
): number {
  // work_start_time을 기준으로 시작 시간 결정
  const startMinutes = timeToMinutes(workStartTime);
  const endMinutes = timeToMinutes(clockOut);

  // 총 근무 시간 (분)
  const totalMinutes = endMinutes - startMinutes;

  // 휴게시간 계산 (분)
  const breakStart = timeToMinutes(breakStartTime);
  const breakEnd = timeToMinutes(breakEndTime);
  const breakMinutes = breakEnd - breakStart;

  // 실 근무시간 = 총 근무시간 - 휴게시간
  const workMinutes = totalMinutes - breakMinutes;

  // 시간 단위로 변환
  return minutesToHours(workMinutes);
}

/**
 * overtime_hours 계산
 * - work_end_time을 초과한 시간 계산
 * - 0.5시간 단위로 반올림/버림
 *   - 0~29분 59초: 0시간
 *   - 30~59분 59초: 0.5시간
 *   - 1시간 0~29분 59초: 1시간
 *   - 1시간 30~59분 59초: 1.5시간
 *
 * @param clockOut 실제 퇴근 시간 (HH:MM:SS)
 * @param workEndTime 퇴근 기준 시간 (HH:MM:SS)
 * @returns 초과근무 시간 (시간 단위, 0.5 단위)
 */
export function calculateOvertimeHours(
  clockOut: string,
  workEndTime: string
): number {
  const clockOutMinutes = timeToMinutes(clockOut);
  const workEndMinutes = timeToMinutes(workEndTime);

  // 초과 근무 시간 (분)
  const overtimeMinutes = clockOutMinutes - workEndMinutes;

  // 0 이하면 초과근무 없음
  if (overtimeMinutes <= 0) {
    return 0;
  }

  // 0.5시간(30분) 단위로 계산
  // 0~29분: 0시간 (버림)
  // 30~59분: 0.5시간
  // 60~89분: 1시간
  // 90~119분: 1.5시간
  const halfHourUnits = Math.floor(overtimeMinutes / 30);

  return halfHourUnits * 0.5;
}

/**
 * status 계산 (정상/지각)
 * @param clockIn 실제 출근 시간 (HH:MM:SS)
 * @param workStartTime 출근 기준 시간 (HH:MM:SS)
 * @returns "정상" | "지각"
 */
export function calculateAttendanceStatus(
  clockIn: string,
  workStartTime: string
): "정상" | "지각" {
  const clockInMinutes = timeToMinutes(clockIn);
  const workStartMinutes = timeToMinutes(workStartTime);

  return clockInMinutes <= workStartMinutes ? "정상" : "지각";
}
