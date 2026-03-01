import { NextResponse } from "next/server";

// 빌드 시점에 고정되는 버전 (배포마다 새로 빌드되므로 변경됨)
const BUILD_VERSION = process.env.NEXT_PUBLIC_BUILD_VERSION || Date.now().toString();

export async function GET() {
  return NextResponse.json(
    { version: BUILD_VERSION },
    {
      headers: {
        "Cache-Control": "no-cache, no-store, must-revalidate",
        "Pragma": "no-cache",
        "Expires": "0",
      },
    }
  );
}
