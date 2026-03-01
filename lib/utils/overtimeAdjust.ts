/**
 * 승인된 연장근로의 start_time/end_time을 실제 출퇴근 기록 기반으로 조정
 */

interface AdjustInput {
  overtimeStartTime: string; // HH:MM
  overtimeEndTime: string;   // HH:MM
  clockIn: string;           // HH:MM:SS
  clockOut: string;          // HH:MM:SS
  breakStartTime: string;    // HH:MM:SS
  breakEndTime: string;      // HH:MM:SS
}

interface AdjustResult {
  startTime: string;  // HH:MM
  endTime: string;    // HH:MM
  hours: number;      // 0.5 단위
}

function toMinutes(timeStr: string): number {
  const [h, m] = timeStr.split(":").map(Number);
  return h * 60 + m;
}

function fromMinutes(mins: number): string {
  const h = Math.floor(mins / 60);
  const m = mins % 60;
  return `${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}`;
}

/** 다음 30분으로 올림 */
function ceilTo30(mins: number): number {
  return Math.ceil(mins / 30) * 30;
}

/** 이전 30분으로 내림 */
function floorTo30(mins: number): number {
  return Math.floor(mins / 30) * 30;
}

export function adjustOvertimeByAttendance(input: AdjustInput): AdjustResult {
  const otStart = toMinutes(input.overtimeStartTime);
  const otEnd = toMinutes(input.overtimeEndTime);
  const clockIn = toMinutes(input.clockIn);
  const clockOut = toMinutes(input.clockOut);
  const breakStart = toMinutes(input.breakStartTime);
  const breakEnd = toMinutes(input.breakEndTime);

  // 조정된 시작: 실제 출근이 신청 시작보다 늦으면 다음 30분으로 올림
  let adjustedStart = otStart;
  if (clockIn > otStart) {
    adjustedStart = ceilTo30(clockIn);
  }

  // 조정된 종료: 실제 퇴근이 신청 종료보다 빠르면 이전 30분으로 내림
  let adjustedEnd = otEnd;
  if (clockOut < otEnd) {
    adjustedEnd = floorTo30(clockOut);
  }

  // 총 시간 계산 (분)
  let totalMinutes = Math.max(0, adjustedEnd - adjustedStart);

  // 휴게시간 겹침 차감
  if (breakStart < breakEnd) {
    const overlapStart = Math.max(adjustedStart, breakStart);
    const overlapEnd = Math.min(adjustedEnd, breakEnd);
    if (overlapStart < overlapEnd) {
      totalMinutes -= (overlapEnd - overlapStart);
    }
  }

  // 0.5시간 단위로 내림
  const hours = Math.floor(Math.max(0, totalMinutes) / 30) * 0.5;

  return {
    startTime: fromMinutes(adjustedStart),
    endTime: fromMinutes(adjustedEnd),
    hours,
  };
}
