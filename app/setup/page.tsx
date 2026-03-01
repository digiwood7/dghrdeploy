"use client";

import { useState, useEffect, useCallback } from "react";
import { useRouter } from "next/navigation";

// ============================================================
// Types
// ============================================================

type Step = 1 | 2 | 3 | 4 | 5;

interface StepInfo {
  title: string;
  description: string;
}

const STEPS: Record<Step, StepInfo> = {
  1: {
    title: "Database Setup",
    description: "Create all required database tables in your Supabase instance.",
  },
  2: {
    title: "Admin Account",
    description: "Create the first administrator account with full system access.",
  },
  3: {
    title: "Workplace",
    description: "Set up your first workplace (office location for attendance tracking).",
  },
  4: {
    title: "Department",
    description: "Create your first department and link it to the admin account.",
  },
  5: {
    title: "Complete",
    description: "Setup is complete. You can now log in and start using the system.",
  },
};

const DIGIWOOD_GREEN = "#4B7B3F";
const DIGIWOOD_GREEN_LIGHT = "#e8f5e3";
const DIGIWOOD_GREEN_DARK = "#3a6231";

// ============================================================
// Main Component
// ============================================================

export default function SetupPage() {
  const router = useRouter();
  const [currentStep, setCurrentStep] = useState<Step>(1);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [setupChecked, setSetupChecked] = useState(false);
  const [setupAlreadyDone, setSetupAlreadyDone] = useState(false);

  // Data collected through the wizard
  const [adminId, setAdminId] = useState<string | null>(null);
  const [workplaceId, setWorkplaceId] = useState<string | null>(null);

  // Check if setup is already complete
  useEffect(() => {
    async function checkSetup() {
      try {
        const res = await fetch("/api/setup/check");
        const data = await res.json();
        if (data.setupComplete) {
          setSetupAlreadyDone(true);
        }
      } catch {
        // If the check fails (e.g., tables don't exist yet), that's fine
      } finally {
        setSetupChecked(true);
      }
    }
    checkSetup();
  }, []);

  const handleNext = useCallback(() => {
    setError(null);
    setCurrentStep((prev) => (prev < 5 ? ((prev + 1) as Step) : prev));
  }, []);

  if (!setupChecked) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ backgroundColor: DIGIWOOD_GREEN }}>
        <div className="text-white text-lg">Checking setup status...</div>
      </div>
    );
  }

  if (setupAlreadyDone) {
    return (
      <div className="flex min-h-screen items-center justify-center" style={{ backgroundColor: DIGIWOOD_GREEN }}>
        <div className="bg-white rounded-xl shadow-lg p-8 max-w-md w-full mx-4 text-center">
          <div className="text-5xl mb-4">&#x2705;</div>
          <h1 className="text-2xl font-bold mb-2" style={{ color: DIGIWOOD_GREEN }}>
            Setup Already Complete
          </h1>
          <p className="text-gray-600 mb-6">
            This system has already been set up. If you need to reconfigure,
            please contact the system administrator.
          </p>
          <button
            onClick={() => router.push("/login")}
            className="w-full text-white font-medium py-3 rounded-lg hover:opacity-90 transition"
            style={{ backgroundColor: DIGIWOOD_GREEN }}
          >
            Go to Login
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="flex min-h-screen items-center justify-center p-4" style={{ backgroundColor: DIGIWOOD_GREEN }}>
      <div className="bg-white rounded-xl shadow-lg w-full max-w-2xl">
        {/* Header */}
        <div className="px-8 pt-8 pb-4">
          <h1 className="text-2xl font-bold" style={{ color: DIGIWOOD_GREEN }}>
            DGHR Setup Wizard
          </h1>
          <p className="text-gray-500 mt-1 text-sm">
            Complete these steps to configure your HR system.
          </p>
        </div>

        {/* Progress Bar */}
        <div className="px-8 pb-6">
          <div className="flex items-center gap-1">
            {([1, 2, 3, 4, 5] as Step[]).map((step) => (
              <div key={step} className="flex-1 flex items-center gap-1">
                <div
                  className="h-2 rounded-full flex-1 transition-all duration-300"
                  style={{
                    backgroundColor:
                      step <= currentStep ? DIGIWOOD_GREEN : "#e5e7eb",
                  }}
                />
              </div>
            ))}
          </div>
          <div className="flex justify-between mt-2">
            {([1, 2, 3, 4, 5] as Step[]).map((step) => (
              <span
                key={step}
                className="text-xs font-medium"
                style={{
                  color: step === currentStep ? DIGIWOOD_GREEN : "#9ca3af",
                }}
              >
                {step}. {STEPS[step].title}
              </span>
            ))}
          </div>
        </div>

        {/* Step Content */}
        <div className="px-8 pb-8">
          {/* Error Display */}
          {error && (
            <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg">
              <p className="text-sm text-red-700">{error}</p>
            </div>
          )}

          {currentStep === 1 && (
            <SchemaStep
              loading={loading}
              setLoading={setLoading}
              setError={setError}
              onComplete={handleNext}
            />
          )}
          {currentStep === 2 && (
            <AdminStep
              loading={loading}
              setLoading={setLoading}
              setError={setError}
              onComplete={(id) => {
                setAdminId(id);
                handleNext();
              }}
            />
          )}
          {currentStep === 3 && (
            <WorkplaceStep
              loading={loading}
              setLoading={setLoading}
              setError={setError}
              onComplete={(id) => {
                setWorkplaceId(id);
                handleNext();
              }}
            />
          )}
          {currentStep === 4 && (
            <DepartmentStep
              loading={loading}
              setLoading={setLoading}
              setError={setError}
              adminId={adminId}
              workplaceId={workplaceId}
              onComplete={handleNext}
            />
          )}
          {currentStep === 5 && <CompleteStep />}
        </div>
      </div>
    </div>
  );
}

// ============================================================
// Step 1: Schema Creation
// ============================================================

function SchemaStep({
  loading,
  setLoading,
  setError,
  onComplete,
}: {
  loading: boolean;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;
  onComplete: () => void;
}) {
  const [done, setDone] = useState(false);
  const [manualRequired, setManualRequired] = useState(false);

  async function handleCreate() {
    setLoading(true);
    setError(null);
    setManualRequired(false);
    try {
      const res = await fetch("/api/setup/schema", { method: "POST" });
      const data = await res.json();
      if (!res.ok) {
        if (data.manualRequired) {
          setManualRequired(true);
          setError(data.error || "Automatic schema creation is not available.");
        } else {
          setError(data.error || "Failed to create database schema.");
        }
        return;
      }
      setDone(true);
    } catch (err) {
      setError("Network error. Make sure the server is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <StepHeader step={1} />
      <div className="bg-gray-50 rounded-lg p-4 mb-6">
        <p className="text-sm text-gray-700 mb-2">
          This will create the following tables in your Supabase database:
        </p>
        <div className="grid grid-cols-2 gap-1 text-xs text-gray-600">
          {[
            "work_places",
            "departments",
            "employees",
            "leave_balances",
            "leave_requests",
            "attendance_logs",
            "overtime_requests",
            "notices",
            "kpi_settings",
            "kpi_company_actuals",
            "kpi_records",
            "evaluation_periods",
            "evaluation_items",
            "self_evaluations",
            "peer_evaluations",
            "evaluation_status",
            "task_categories",
            "tasks",
            "task_member_orders",
          ].map((t) => (
            <div key={t} className="font-mono py-0.5">
              {t}
            </div>
          ))}
        </div>
      </div>

      {done ? (
        <div className="space-y-4">
          <div className="p-3 rounded-lg text-sm font-medium" style={{ backgroundColor: DIGIWOOD_GREEN_LIGHT, color: DIGIWOOD_GREEN_DARK }}>
            Database schema created successfully.
          </div>
          <button
            onClick={onComplete}
            className="w-full text-white font-medium py-3 rounded-lg hover:opacity-90 transition"
            style={{ backgroundColor: DIGIWOOD_GREEN }}
          >
            Next: Create Admin Account
          </button>
        </div>
      ) : (
        <div className="space-y-3">
          <button
            onClick={handleCreate}
            disabled={loading}
            className="w-full text-white font-medium py-3 rounded-lg hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: DIGIWOOD_GREEN }}
          >
            {loading ? "Creating tables..." : "Create Database Tables"}
          </button>
          {manualRequired && (
            <button
              onClick={() => {
                setDone(true);
                setError(null);
              }}
              className="w-full font-medium py-3 rounded-lg border-2 hover:opacity-90 transition text-sm"
              style={{ borderColor: DIGIWOOD_GREEN, color: DIGIWOOD_GREEN }}
            >
              I have run the SQL manually -- Continue
            </button>
          )}
        </div>
      )}
    </div>
  );
}

// ============================================================
// Step 2: Admin Account
// ============================================================

function AdminStep({
  loading,
  setLoading,
  setError,
  onComplete,
}: {
  loading: boolean;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;
  onComplete: (adminId: string) => void;
}) {
  const [form, setForm] = useState({
    employee_number: "001",
    name: "",
    email: "",
    password: "",
    passwordConfirm: "",
  });

  function updateForm(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    // Validation
    if (!form.name.trim()) {
      setError("Name is required.");
      return;
    }
    if (!form.email.trim()) {
      setError("Email is required.");
      return;
    }
    if (!form.email.includes("@")) {
      setError("Please enter a valid email address.");
      return;
    }
    if (form.password.length < 6) {
      setError("Password must be at least 6 characters.");
      return;
    }
    if (form.password !== form.passwordConfirm) {
      setError("Passwords do not match.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/setup/admin", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          employee_number: form.employee_number,
          name: form.name,
          email: form.email,
          password: form.password,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create admin account.");
        return;
      }
      onComplete(data.employee.id);
    } catch (err) {
      setError("Network error. Make sure the server is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <StepHeader step={2} />
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          label="Employee Number"
          value={form.employee_number}
          onChange={(v) => updateForm("employee_number", v)}
          placeholder="001"
          required
        />
        <FormField
          label="Full Name"
          value={form.name}
          onChange={(v) => updateForm("name", v)}
          placeholder="John Doe"
          required
        />
        <FormField
          label="Email"
          type="email"
          value={form.email}
          onChange={(v) => updateForm("email", v)}
          placeholder="admin@example.com"
          required
        />
        <FormField
          label="Password"
          type="password"
          value={form.password}
          onChange={(v) => updateForm("password", v)}
          placeholder="Minimum 6 characters"
          required
        />
        <FormField
          label="Confirm Password"
          type="password"
          value={form.passwordConfirm}
          onChange={(v) => updateForm("passwordConfirm", v)}
          placeholder="Re-enter password"
          required
        />
        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full text-white font-medium py-3 rounded-lg hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: DIGIWOOD_GREEN }}
          >
            {loading ? "Creating account..." : "Create Admin Account"}
          </button>
        </div>
      </form>
    </div>
  );
}

// ============================================================
// Step 3: Workplace
// ============================================================

function WorkplaceStep({
  loading,
  setLoading,
  setError,
  onComplete,
}: {
  loading: boolean;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;
  onComplete: (workplaceId: string) => void;
}) {
  const [form, setForm] = useState({
    name: "",
    address: "",
    latitude: "",
    longitude: "",
    radius_meter: "150",
  });

  function updateForm(key: string, value: string) {
    setForm((prev) => ({ ...prev, [key]: value }));
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!form.name.trim()) {
      setError("Workplace name is required.");
      return;
    }
    if (!form.address.trim()) {
      setError("Address is required.");
      return;
    }

    const lat = parseFloat(form.latitude);
    const lng = parseFloat(form.longitude);
    const radius = parseInt(form.radius_meter, 10);

    if (isNaN(lat) || lat < -90 || lat > 90) {
      setError("Latitude must be a number between -90 and 90.");
      return;
    }
    if (isNaN(lng) || lng < -180 || lng > 180) {
      setError("Longitude must be a number between -180 and 180.");
      return;
    }
    if (isNaN(radius) || radius < 10) {
      setError("Radius must be at least 10 meters.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/setup/workplace", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: form.name,
          address: form.address,
          latitude: lat,
          longitude: lng,
          radius_meter: radius,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create workplace.");
        return;
      }
      onComplete(data.workplace.id);
    } catch (err) {
      setError("Network error. Make sure the server is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <StepHeader step={3} />
      <div className="bg-gray-50 rounded-lg p-3 mb-4">
        <p className="text-xs text-gray-600">
          The workplace defines the GPS location and radius used for attendance
          check-in. Employees must be within this radius to clock in.
        </p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          label="Workplace Name"
          value={form.name}
          onChange={(v) => updateForm("name", v)}
          placeholder="Main Office"
          required
        />
        <FormField
          label="Address"
          value={form.address}
          onChange={(v) => updateForm("address", v)}
          placeholder="123 Business Ave, City"
          required
        />
        <div className="grid grid-cols-2 gap-4">
          <FormField
            label="Latitude"
            type="text"
            value={form.latitude}
            onChange={(v) => updateForm("latitude", v)}
            placeholder="37.5665"
            required
          />
          <FormField
            label="Longitude"
            type="text"
            value={form.longitude}
            onChange={(v) => updateForm("longitude", v)}
            placeholder="126.9780"
            required
          />
        </div>
        <FormField
          label="Check-in Radius (meters)"
          type="number"
          value={form.radius_meter}
          onChange={(v) => updateForm("radius_meter", v)}
          placeholder="150"
          required
        />
        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full text-white font-medium py-3 rounded-lg hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: DIGIWOOD_GREEN }}
          >
            {loading ? "Creating workplace..." : "Create Workplace"}
          </button>
        </div>
      </form>
    </div>
  );
}

// ============================================================
// Step 4: Department
// ============================================================

function DepartmentStep({
  loading,
  setLoading,
  setError,
  adminId,
  workplaceId,
  onComplete,
}: {
  loading: boolean;
  setLoading: (v: boolean) => void;
  setError: (v: string | null) => void;
  adminId: string | null;
  workplaceId: string | null;
  onComplete: () => void;
}) {
  const [name, setName] = useState("");

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Department name is required.");
      return;
    }
    if (!workplaceId) {
      setError("No workplace found. Please go back and create a workplace first.");
      return;
    }
    if (!adminId) {
      setError("No admin account found. Please go back and create an admin first.");
      return;
    }

    setLoading(true);
    try {
      const res = await fetch("/api/setup/department", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name,
          workplace_id: workplaceId,
          manager_id: adminId,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setError(data.error || "Failed to create department.");
        return;
      }
      onComplete();
    } catch (err) {
      setError("Network error. Make sure the server is running.");
    } finally {
      setLoading(false);
    }
  }

  return (
    <div>
      <StepHeader step={4} />
      <div className="bg-gray-50 rounded-lg p-3 mb-4">
        <p className="text-xs text-gray-600">
          Create your first department. The admin account you just created will
          be assigned as the department manager.
        </p>
      </div>
      <form onSubmit={handleSubmit} className="space-y-4">
        <FormField
          label="Department Name"
          value={name}
          onChange={setName}
          placeholder="Administration"
          required
        />
        <div className="text-sm text-gray-500 space-y-1">
          <p>
            <span className="font-medium text-gray-700">Workplace:</span>{" "}
            {workplaceId ? `Linked (${workplaceId.slice(0, 8)}...)` : "Not set"}
          </p>
          <p>
            <span className="font-medium text-gray-700">Manager:</span>{" "}
            {adminId ? `Admin (${adminId.slice(0, 8)}...)` : "Not set"}
          </p>
        </div>
        <div className="pt-2">
          <button
            type="submit"
            disabled={loading}
            className="w-full text-white font-medium py-3 rounded-lg hover:opacity-90 transition disabled:opacity-50 disabled:cursor-not-allowed"
            style={{ backgroundColor: DIGIWOOD_GREEN }}
          >
            {loading ? "Creating department..." : "Create Department & Finish"}
          </button>
        </div>
      </form>
    </div>
  );
}

// ============================================================
// Step 5: Complete
// ============================================================

function CompleteStep() {
  const router = useRouter();

  return (
    <div className="text-center py-4">
      <div className="text-5xl mb-4">&#x1F389;</div>
      <h2 className="text-2xl font-bold mb-2" style={{ color: DIGIWOOD_GREEN }}>
        Setup Complete!
      </h2>
      <p className="text-gray-600 mb-6">
        Your DGHR system is ready to use. You can now log in with the admin
        account you just created.
      </p>
      <div className="bg-gray-50 rounded-lg p-4 mb-6 text-sm text-left">
        <p className="font-medium text-gray-700 mb-2">What you can do next:</p>
        <ul className="space-y-1 text-gray-600">
          <li>- Add more employees in Dashboard &gt; Employees</li>
          <li>- Create additional workplaces and departments</li>
          <li>- Configure KPI settings</li>
          <li>- Set up evaluation periods</li>
        </ul>
      </div>
      <button
        onClick={() => router.push("/login")}
        className="w-full text-white font-medium py-3 rounded-lg hover:opacity-90 transition"
        style={{ backgroundColor: DIGIWOOD_GREEN }}
      >
        Go to Login
      </button>
    </div>
  );
}

// ============================================================
// Shared UI Components
// ============================================================

function StepHeader({ step }: { step: Step }) {
  const info = STEPS[step];
  return (
    <div className="mb-6">
      <div className="flex items-center gap-3 mb-1">
        <span
          className="inline-flex items-center justify-center w-7 h-7 rounded-full text-white text-sm font-bold"
          style={{ backgroundColor: DIGIWOOD_GREEN }}
        >
          {step}
        </span>
        <h2 className="text-lg font-semibold text-gray-900">{info.title}</h2>
      </div>
      <p className="text-sm text-gray-500 ml-10">{info.description}</p>
    </div>
  );
}

function FormField({
  label,
  value,
  onChange,
  placeholder,
  type = "text",
  required = false,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  type?: string;
  required?: boolean;
}) {
  return (
    <div>
      <label className="block text-sm font-medium text-gray-700 mb-1">
        {label}
        {required && <span className="text-red-500 ml-0.5">*</span>}
      </label>
      <input
        type={type}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        required={required}
        className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:outline-none focus:ring-2 focus:border-transparent transition text-sm"
        style={
          {
            "--tw-ring-color": DIGIWOOD_GREEN,
          } as React.CSSProperties
        }
      />
    </div>
  );
}
