import { NextRequest, NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { hashPassword } from "@/lib/auth/password";

/**
 * POST /api/setup/admin
 *
 * Create the first employee with role "super_admin".
 * This endpoint is only available when no employees exist yet.
 *
 * Body: { employee_number, name, email, password }
 */
export async function POST(request: NextRequest) {
  try {
    const supabase = createServiceClient();

    // Guard: Check if employees already exist
    const { count, error: countError } = await supabase
      .from("employees")
      .select("*", { count: "exact", head: true });

    if (countError) {
      console.error("Failed to check employees:", countError);
      return NextResponse.json(
        { error: "Failed to check existing employees. Make sure the database schema has been created." },
        { status: 500 }
      );
    }

    if (count && count > 0) {
      return NextResponse.json(
        { error: "An admin account already exists. This endpoint is only available during initial setup." },
        { status: 403 }
      );
    }

    // Parse and validate request body
    const body = await request.json();
    const { employee_number, name, email, password } = body;

    if (!employee_number || !employee_number.trim()) {
      return NextResponse.json(
        { error: "Employee number is required." },
        { status: 400 }
      );
    }

    if (!name || !name.trim()) {
      return NextResponse.json(
        { error: "Name is required." },
        { status: 400 }
      );
    }

    if (!email || !email.trim()) {
      return NextResponse.json(
        { error: "Email is required." },
        { status: 400 }
      );
    }

    if (!email.includes("@")) {
      return NextResponse.json(
        { error: "Please provide a valid email address." },
        { status: 400 }
      );
    }

    if (!password || password.length < 6) {
      return NextResponse.json(
        { error: "Password must be at least 6 characters." },
        { status: 400 }
      );
    }

    // Hash the password
    const hashedPassword = await hashPassword(password);

    // Create the admin employee
    // Note: department_id is NULL initially; it will be set when the department is created in step 4
    const today = new Date().toISOString().split("T")[0]; // YYYY-MM-DD

    const { data, error } = await supabase
      .from("employees")
      .insert({
        employee_number: employee_number.trim(),
        name: name.trim(),
        email: email.trim().toLowerCase(),
        password: hashedPassword,
        position: "Administrator",
        role: "super_admin",
        join_date: today,
      })
      .select()
      .single();

    if (error) {
      console.error("Failed to create admin:", error);

      if (error.code === "23505") {
        // Unique constraint violation
        if (error.message.includes("email")) {
          return NextResponse.json(
            { error: "An account with this email already exists." },
            { status: 409 }
          );
        }
        if (error.message.includes("employee_number")) {
          return NextResponse.json(
            { error: "An account with this employee number already exists." },
            { status: 409 }
          );
        }
      }

      return NextResponse.json(
        { error: `Failed to create admin account: ${error.message}` },
        { status: 500 }
      );
    }

    // Return the created employee (without password)
    const { password: _pw, ...safeEmployee } = data;

    return NextResponse.json(
      {
        success: true,
        message: "Admin account created successfully.",
        employee: safeEmployee,
      },
      { status: 201 }
    );
  } catch (error) {
    console.error("Admin creation failed:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred while creating the admin account." },
      { status: 500 }
    );
  }
}
