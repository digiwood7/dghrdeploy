import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * POST /api/setup/workplace
 *
 * Create the first workplace (office location for GPS-based attendance check-in).
 * During initial setup, this is allowed without authentication.
 * After setup is complete, only super_admin can create workplaces.
 *
 * Body: { name, address, latitude, longitude, radius_meter }
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = createServiceClient();

    // Guard: Check if this is initial setup (only 1 employee with no department)
    // or if a super_admin is making the request
    const { count: employeeCount } = await supabase
      .from("employees")
      .select("*", { count: "exact", head: true });

    const { count: workplaceCount } = await supabase
      .from("work_places")
      .select("*", { count: "exact", head: true });

    // During setup: allow if we have 1 employee (the admin) and 0 workplaces
    const isInitialSetup =
      (employeeCount === 1 || employeeCount === 0) &&
      (workplaceCount === 0 || workplaceCount === null);

    if (!isInitialSetup) {
      // After setup, check for authentication
      const { cookies } = await import("next/headers");
      const cookieStore = await cookies();
      const employeeId = cookieStore.get("employee_id")?.value;

      if (!employeeId) {
        return NextResponse.json(
          { error: "Authentication required." },
          { status: 401 }
        );
      }

      // Check if user is super_admin
      const { data: user } = await supabase
        .from("employees")
        .select("role")
        .eq("id", employeeId)
        .single();

      if (!user || user.role !== "super_admin") {
        return NextResponse.json(
          { error: "Only super_admin can create workplaces after initial setup." },
          { status: 403 }
        );
      }
    }

    // Parse and validate request body
    const body = await request.json();
    const { name, address, latitude, longitude, radius_meter } = body;

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: "Workplace name is required." },
        { status: 400 }
      );
    }

    if (!address || !address.trim()) {
      return NextResponse.json(
        { error: "Address is required." },
        { status: 400 }
      );
    }

    const lat = parseFloat(latitude);
    const lng = parseFloat(longitude);
    const radius = parseInt(radius_meter, 10);

    if (isNaN(lat) || lat < -90 || lat > 90) {
      return NextResponse.json(
        { error: "Latitude must be a number between -90 and 90." },
        { status: 400 }
      );
    }

    if (isNaN(lng) || lng < -180 || lng > 180) {
      return NextResponse.json(
        { error: "Longitude must be a number between -180 and 180." },
        { status: 400 }
      );
    }

    if (isNaN(radius) || radius < 10) {
      return NextResponse.json(
        { error: "Radius must be at least 10 meters." },
        { status: 400 }
      );
    }

    // Create the workplace
    const { data, error } = await supabase
      .from("work_places")
      .insert({
        name: name.trim(),
        address: address.trim(),
        latitude: lat,
        longitude: lng,
        radius_meter: radius,
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to create workplace:", error);
      return NextResponse.json(
        { error: `Failed to create workplace: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json(
      {
        success: true,
        message: "Workplace created successfully.",
        workplace: data,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Workplace creation failed:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while creating the workplace." },
      { status: 500 }
    );
  }
}
