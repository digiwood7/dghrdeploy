import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * GET /api/setup/check
 *
 * Check if the initial setup has been completed.
 * Returns { setupComplete: true } if at least one employee exists.
 */
export async function GET() {
  try {
    const supabase = createServiceClient();

    // Check if the employees table exists and has any rows
    const { count, error } = await supabase
      .from("employees")
      .select("*", { count: "exact", head: true });

    if (error) {
      // If the table doesn't exist, setup is not complete
      if (
        error.message.includes("does not exist") ||
        error.code === "42P01"
      ) {
        return NextResponse.json({ setupComplete: false });
      }
      throw error;
    }

    return NextResponse.json({
      setupComplete: (count ?? 0) > 0,
    });
  } catch (error) {
    console.error("Setup check failed:", error);
    return NextResponse.json(
      { setupComplete: false, error: "Failed to check setup status." },
      { status: 500 }
    );
  }
}
