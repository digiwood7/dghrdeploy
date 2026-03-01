import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";

/**
 * POST /api/setup/department
 *
 * Create the first department and link it to the admin employee.
 * This also updates the admin's department_id and check_in_location_id.
 *
 * Body: { name, workplace_id, manager_id }
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = createServiceClient();

    // Guard: Check if this is initial setup
    const { count: deptCount } = await supabase
      .from("departments")
      .select("*", { count: "exact", head: true });

    const { count: employeeCount } = await supabase
      .from("employees")
      .select("*", { count: "exact", head: true });

    // During setup: allow if we have 1 employee and 0 departments
    const isInitialSetup =
      (employeeCount === 1) && (deptCount === 0 || deptCount === null);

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
          { error: "Only super_admin can create departments after initial setup." },
          { status: 403 }
        );
      }
    }

    // Parse and validate request body
    const body = await request.json();
    const { name, workplace_id, manager_id } = body;

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: "Department name is required." },
        { status: 400 }
      );
    }

    if (!workplace_id) {
      return NextResponse.json(
        { error: "Workplace ID is required." },
        { status: 400 }
      );
    }

    // Verify the workplace exists
    const { data: workplace, error: wpError } = await supabase
      .from("work_places")
      .select("id")
      .eq("id", workplace_id)
      .single();

    if (wpError || !workplace) {
      return NextResponse.json(
        { error: "The specified workplace does not exist." },
        { status: 400 }
      );
    }

    // Verify the manager exists (if provided)
    if (manager_id) {
      const { data: manager, error: mgrError } = await supabase
        .from("employees")
        .select("id")
        .eq("id", manager_id)
        .single();

      if (mgrError || !manager) {
        return NextResponse.json(
          { error: "The specified manager does not exist." },
          { status: 400 }
        );
      }
    }

    // Create the department
    const { data: department, error: deptError } = await supabase
      .from("departments")
      .insert({
        name: name.trim(),
        work_place_id: workplace_id,
        manager_id: manager_id || null,
      })
      .select()
      .single();

    if (deptError) {
      console.error("Failed to create department:", deptError);
      return NextResponse.json(
        { error: `Failed to create department: ${deptError.message}` },
        { status: 500 }
      );
    }

    // Update the admin employee's department_id and check_in_location_id
    if (manager_id) {
      const { error: updateError } = await supabase
        .from("employees")
        .update({
          department_id: department.id,
          check_in_location_id: workplace_id,
        })
        .eq("id", manager_id);

      if (updateError) {
        console.error("Failed to update admin employee:", updateError);
        // Don't fail the whole request - department was created successfully
        return NextResponse.json(
          {
            success: true,
            message: "Department created, but failed to link admin employee.",
            warning: `Could not update employee: ${updateError.message}`,
            department,
          },
          { status: 201 }
        );
      }
    }

    return NextResponse.json(
      {
        success: true,
        message: "Department created and admin account linked successfully.",
        department,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Department creation failed:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while creating the department." },
      { status: 500 }
    );
  }
}
