import { NextResponse } from "next/server";
import { createServiceClient } from "@/lib/supabase/server";
import { readFileSync } from "fs";
import { resolve } from "path";

/**
 * POST /api/setup/schema
 *
 * Execute the setup.sql file to create all database tables.
 * Uses the Supabase service role client to execute raw SQL.
 */
export async function POST() {
  try {
    const supabase = createServiceClient();

    // Guard: if employees table already has data, skip schema creation
    try {
      const { count } = await supabase
        .from("employees")
        .select("*", { count: "exact", head: true });
      if (count && count > 0) {
        return NextResponse.json(
          { error: "Setup has already been completed. Schema creation is blocked." },
          { status: 403 }
        );
      }
    } catch {
      // Table might not exist yet, which is fine - we're about to create it
    }

    // Read the SQL file
    let sql: string;
    try {
      const sqlPath = resolve(process.cwd(), "sql", "setup.sql");
      sql = readFileSync(sqlPath, "utf-8");
    } catch (err) {
      console.error("Failed to read setup.sql:", err);
      return NextResponse.json(
        { error: "Failed to read setup.sql file. Make sure it exists in the sql/ directory." },
        { status: 500 }
      );
    }

    // Execute the SQL using Supabase's rpc or raw query
    // The service role client can execute SQL via the REST API
    const { error } = await supabase.rpc("exec_sql", { query: sql }).maybeSingle();

    if (error) {
      // If the exec_sql function doesn't exist, try splitting and executing
      // statements individually. This is a common pattern when the DB doesn't
      // have a raw SQL execution function.
      if (error.message.includes("exec_sql") || error.code === "42883") {
        // Fall back to executing via the Supabase Management API or
        // individual table creation checks
        return await executeSchemaFallback(supabase, sql);
      }

      console.error("Schema execution failed:", error);
      return NextResponse.json(
        { error: `Failed to execute schema: ${error.message}` },
        { status: 500 }
      );
    }

    return NextResponse.json({ success: true, message: "Database schema created successfully." });
  } catch (error) {
    console.error("Schema setup failed:", error);
    return NextResponse.json(
      { error: "An unexpected error occurred during schema setup." },
      { status: 500 }
    );
  }
}

/**
 * Fallback: Execute SQL by calling the Supabase SQL endpoint directly.
 * This uses the service role key to authenticate with the PostgREST SQL endpoint.
 */
async function executeSchemaFallback(
  supabase: ReturnType<typeof createServiceClient>,
  sql: string
) {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const serviceKey = process.env.SUPABASE_SERVICE_ROLE_KEY;

  if (!supabaseUrl || !serviceKey) {
    return NextResponse.json(
      { error: "Supabase URL or Service Role Key is not configured." },
      { status: 500 }
    );
  }

  try {
    // Use the Supabase SQL endpoint (available via the Management API)
    // The /rest/v1/rpc endpoint won't work for raw SQL, so we use the
    // pg_net extension or direct SQL execution via the SQL endpoint
    const response = await fetch(`${supabaseUrl}/rest/v1/rpc/`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        apikey: serviceKey,
        Authorization: `Bearer ${serviceKey}`,
        Prefer: "return=minimal",
      },
      body: JSON.stringify({}),
    });

    // If the above doesn't work, try creating a temporary function
    // that wraps our SQL and execute it
    const createFnSql = `
      CREATE OR REPLACE FUNCTION _dghr_setup_schema()
      RETURNS void AS $$
      BEGIN
        -- The actual schema SQL will be executed separately
      END;
      $$ LANGUAGE plpgsql;
    `;

    // Since we can't execute arbitrary SQL through PostgREST,
    // we need to use the Supabase SQL API endpoint
    const sqlResponse = await fetch(`${supabaseUrl}/sql`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
      },
      body: JSON.stringify({ query: sql }),
    });

    if (sqlResponse.ok) {
      return NextResponse.json({
        success: true,
        message: "Database schema created successfully.",
      });
    }

    // Try the /pg endpoint as well (newer Supabase versions)
    const pgResponse = await fetch(`${supabaseUrl}/pg/query`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${serviceKey}`,
        apikey: serviceKey,
      },
      body: JSON.stringify({ query: sql }),
    });

    if (pgResponse.ok) {
      return NextResponse.json({
        success: true,
        message: "Database schema created successfully.",
      });
    }

    // If all API methods fail, provide instructions for manual setup
    return NextResponse.json(
      {
        error:
          "Automatic schema creation is not available. Please run the SQL manually:\n\n" +
          "1. Go to your Supabase dashboard\n" +
          "2. Navigate to SQL Editor\n" +
          "3. Copy the contents of sql/setup.sql\n" +
          "4. Paste and run it in the SQL Editor\n" +
          "5. Then click 'Next' to continue setup",
        manualRequired: true,
        sqlPath: "sql/setup.sql",
      },
      { status: 422 }
    );
  } catch (err) {
    console.error("Schema fallback execution failed:", err);
    return NextResponse.json(
      {
        error:
          "Failed to execute schema automatically. Please run sql/setup.sql manually in the Supabase SQL Editor.",
        manualRequired: true,
      },
      { status: 422 }
    );
  }
}
