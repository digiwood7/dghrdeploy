/**
 * Haversine 공식을 사용하여 두 좌표 간의 거리를 계산합니다.
 * @param lat1 첫 번째 위치의 위도
 * @param lng1 첫 번째 위치의 경도
 * @param lat2 두 번째 위치의 위도
 * @param lng2 두 번째 위치의 경도
 * @returns 두 좌표 간의 거리 (미터)
 */
export function calculateDistance(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371000; // 지구 반지름 (미터)
  const toRad = (deg: number) => (deg * Math.PI) / 180;

  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) *
      Math.cos(toRad(lat2)) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c; // 거리 (미터)
}

/**
 * User-Agent를 분석하여 모바일 기기인지 확인합니다.
 * @param userAgent 브라우저 User-Agent 문자열
 * @returns 모바일 기기 여부
 */
export function isMobileDevice(userAgent: string): boolean {
  const mobileRegex =
    /Android|webOS|iPhone|iPad|iPod|BlackBerry|IEMobile|Opera Mini|Mobile|mobile|CriOS/i;
  return mobileRegex.test(userAgent);
}
