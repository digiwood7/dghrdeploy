"use client";

import { useEffect } from "react";

const VERSION_KEY = "app_version";

export default function VersionChecker() {
  useEffect(() => {
    const checkVersion = async () => {
      try {
        // 서버에서 현재 버전 가져오기
        const response = await fetch("/api/version", { cache: "no-store" });
        if (!response.ok) return;

        const { version } = await response.json();
        const storedVersion = localStorage.getItem(VERSION_KEY);

        if (storedVersion && storedVersion !== version) {
          // 버전이 다르면 캐시 삭제 후 강제 새로고침
          console.log(`Version mismatch: ${storedVersion} → ${version}, refreshing...`);

          // 캐시 스토리지 삭제 (Service Worker 캐시)
          if ("caches" in window) {
            const cacheNames = await caches.keys();
            await Promise.all(cacheNames.map((name) => caches.delete(name)));
          }

          // 새 버전 저장
          localStorage.setItem(VERSION_KEY, version);

          // 강제 새로고침 (캐시 무시)
          window.location.reload();
        } else if (!storedVersion) {
          // 첫 방문시 버전 저장
          localStorage.setItem(VERSION_KEY, version);
        }
      } catch (error) {
        console.error("Version check failed:", error);
      }
    };

    // 페이지 로드 시 버전 체크
    checkVersion();

    // 페이지가 다시 보일 때 (탭 전환, 앱 재진입) 버전 체크
    const handleVisibilityChange = () => {
      if (document.visibilityState === "visible") {
        checkVersion();
      }
    };

    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      document.removeEventListener("visibilitychange", handleVisibilityChange);
    };
  }, []);

  return null; // UI 없음
}
