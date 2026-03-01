import type { NextConfig } from "next";

// 빌드 시점의 타임스탬프 (배포마다 고유)
const BUILD_VERSION = Date.now().toString();

const nextConfig: NextConfig = {
  // 환경 변수로 빌드 버전 전달
  env: {
    NEXT_PUBLIC_BUILD_VERSION: BUILD_VERSION,
  },

  // 배포마다 고유한 빌드 ID 생성 (캐시 무효화)
  generateBuildId: async () => {
    return `build-${BUILD_VERSION}`;
  },

  // 캐시 헤더 설정
  headers: async () => {
    return [
      {
        // API 라우트는 캐시하지 않음
        source: "/api/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
        ],
      },
      {
        // 대시보드 페이지는 캐시하지 않음
        source: "/dashboard/:path*",
        headers: [
          {
            key: "Cache-Control",
            value: "no-cache, no-store, must-revalidate",
          },
          {
            key: "Pragma",
            value: "no-cache",
          },
          {
            key: "Expires",
            value: "0",
          },
        ],
      },
    ];
  },
};

export default nextConfig;
