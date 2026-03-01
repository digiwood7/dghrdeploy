-- =====================================================
-- DGHR Unified Schema Setup
-- =====================================================
-- This file contains the complete database schema for the DGHR
-- HR management system. It merges all migration files into a
-- single idempotent setup script.
--
-- Tables (19):
--   1.  work_places
--   2.  departments
--   3.  employees (includes work_time and ordinary_wage columns)
--   4.  leave_balances
--   5.  leave_requests
--   6.  attendance_logs (includes work_hours columns)
--   7.  overtime_requests
--   8.  notices
--   9.  kpi_settings
--   10. kpi_company_actuals
--   11. kpi_records
--   12. evaluation_periods
--   13. evaluation_items
--   14. self_evaluations
--   15. peer_evaluations
--   16. evaluation_status
--   17. task_categories
--   18. tasks
--   19. task_member_orders
--
-- Sources merged:
--   - supabase/schema.sql
--   - supabase/create_overtime_requests_table.sql
--   - supabase/create_notices_table.sql
--   - supabase/add_work_hours_columns.sql
--   - supabase/add_work_time_columns.sql
--   - supabase/add_ordinary_wage_column.sql
--   - supabase/migrations/20260127_create_kpi_tables.sql
--   - supabase/migrations/20260128_add_kpi_percentage_cumulative.sql
--   - supabase/migrations/20260204_evaluation_tables_with_rls.sql
--   - supabase/migrations/20260212_task_management_tables.sql
-- =====================================================


-- =====================================================
-- Trigger Function: update_updated_at_column()
-- Shared by multiple tables for automatic updated_at
-- =====================================================
CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc', NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;


-- =====================================================
-- 1. work_places (작업장/출퇴근 장소)
-- =====================================================
CREATE TABLE IF NOT EXISTS work_places (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  address TEXT NOT NULL,
  latitude FLOAT NOT NULL,
  longitude FLOAT NOT NULL,
  radius_meter INTEGER DEFAULT 150,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

DROP TRIGGER IF EXISTS update_work_places_updated_at ON work_places;
CREATE TRIGGER update_work_places_updated_at
  BEFORE UPDATE ON work_places
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_work_places_name ON work_places(name);
CREATE INDEX IF NOT EXISTS idx_work_places_created_at ON work_places(created_at DESC);

ALTER TABLE work_places ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'work_places' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON work_places FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'work_places' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON work_places FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'work_places' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON work_places FOR UPDATE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'work_places' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON work_places FOR DELETE USING (true);
  END IF;
END $$;


-- =====================================================
-- 2. departments (부서)
-- =====================================================
CREATE TABLE IF NOT EXISTS departments (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  manager_id TEXT,
  work_place_id UUID NOT NULL REFERENCES work_places(id) ON DELETE CASCADE,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

DROP TRIGGER IF EXISTS update_departments_updated_at ON departments;
CREATE TRIGGER update_departments_updated_at
  BEFORE UPDATE ON departments
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_departments_name ON departments(name);
CREATE INDEX IF NOT EXISTS idx_departments_work_place_id ON departments(work_place_id);
CREATE INDEX IF NOT EXISTS idx_departments_created_at ON departments(created_at DESC);

ALTER TABLE departments ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'departments' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON departments FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'departments' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON departments FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'departments' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON departments FOR UPDATE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'departments' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON departments FOR DELETE USING (true);
  END IF;
END $$;


-- =====================================================
-- 3. employees (직원)
--    Merged columns from:
--    - add_work_time_columns.sql (work_start_time, work_end_time, break_start_time, break_end_time)
--    - add_ordinary_wage_column.sql (ordinary_wage)
-- =====================================================
CREATE TABLE IF NOT EXISTS employees (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_number TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  password TEXT NOT NULL,
  department_id UUID NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  position TEXT NOT NULL,
  role TEXT NOT NULL CHECK (role IN ('user', 'manager', 'super_admin')),
  join_date TEXT NOT NULL,
  leave_start_date DATE,                    -- 연차 산정 기준일 (입사일과 다를 수 있음)
  phone_number TEXT,
  address TEXT,
  resident_id TEXT,
  bank_name TEXT,
  account_number TEXT,
  base_salary NUMERIC,
  meal_allowance NUMERIC,
  transportation_allowance NUMERIC,
  work_start_time TIME,                     -- 출근 기준 시간 (예: 09:00:00)
  work_end_time TIME,                       -- 퇴근 기준 시간 (예: 18:00:00)
  break_start_time TIME,                    -- 휴게 시작 시간 (예: 12:00:00)
  break_end_time TIME,                      -- 휴게 종료 시간 (예: 13:00:00)
  ordinary_wage NUMERIC,                    -- 시간당 통상임금 (기본급+식대+교통비)/209
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

DROP TRIGGER IF EXISTS update_employees_updated_at ON employees;
CREATE TRIGGER update_employees_updated_at
  BEFORE UPDATE ON employees
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_employees_employee_number ON employees(employee_number);
CREATE INDEX IF NOT EXISTS idx_employees_email ON employees(email);
CREATE INDEX IF NOT EXISTS idx_employees_department_id ON employees(department_id);
CREATE INDEX IF NOT EXISTS idx_employees_name ON employees(name);
CREATE INDEX IF NOT EXISTS idx_employees_created_at ON employees(created_at DESC);

ALTER TABLE employees ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'employees' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON employees FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'employees' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON employees FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'employees' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON employees FOR UPDATE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'employees' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON employees FOR DELETE USING (true);
  END IF;
END $$;

COMMENT ON COLUMN employees.work_start_time IS '출근 기준 시간 (예: 09:00:00)';
COMMENT ON COLUMN employees.work_end_time IS '퇴근 기준 시간 (예: 18:00:00)';
COMMENT ON COLUMN employees.break_start_time IS '휴게 시작 시간 (예: 12:00:00)';
COMMENT ON COLUMN employees.break_end_time IS '휴게 종료 시간 (예: 13:00:00)';
COMMENT ON COLUMN employees.ordinary_wage IS '시간당 통상임금 (기본급+식대+교통비)/209';


-- =====================================================
-- 4. leave_balances (연차 잔액)
-- =====================================================
CREATE TABLE IF NOT EXISTS leave_balances (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  cycle_year INTEGER NOT NULL,              -- 연차 기준일 기준 주기 연도 (1, 2, 3, ...)
  total_days FLOAT NOT NULL DEFAULT 0,
  used_days FLOAT NOT NULL DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  UNIQUE(employee_id, cycle_year)
);

DROP TRIGGER IF EXISTS update_leave_balances_updated_at ON leave_balances;
CREATE TRIGGER update_leave_balances_updated_at
  BEFORE UPDATE ON leave_balances
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_leave_balances_employee_id ON leave_balances(employee_id);
CREATE INDEX IF NOT EXISTS idx_leave_balances_cycle_year ON leave_balances(cycle_year);
CREATE INDEX IF NOT EXISTS idx_leave_balances_employee_cycle ON leave_balances(employee_id, cycle_year);
CREATE INDEX IF NOT EXISTS idx_leave_balances_created_at ON leave_balances(created_at DESC);

ALTER TABLE leave_balances ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leave_balances' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON leave_balances FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leave_balances' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON leave_balances FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leave_balances' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON leave_balances FOR UPDATE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leave_balances' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON leave_balances FOR DELETE USING (true);
  END IF;
END $$;


-- =====================================================
-- 5. leave_requests (휴가 요청)
-- =====================================================
CREATE TABLE IF NOT EXISTS leave_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  type TEXT NOT NULL CHECK (type IN ('연차', '반차', '병가')),
  start_date TEXT NOT NULL,
  end_date TEXT NOT NULL,
  days_count FLOAT NOT NULL DEFAULT 1,      -- 반차: 0.5, 연차/병가: 1
  reason TEXT NOT NULL,
  status TEXT NOT NULL CHECK (status IN ('대기', '승인', '반려')),
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

DROP TRIGGER IF EXISTS update_leave_requests_updated_at ON leave_requests;
CREATE TRIGGER update_leave_requests_updated_at
  BEFORE UPDATE ON leave_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_leave_requests_user_id ON leave_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_leave_requests_status ON leave_requests(status);
CREATE INDEX IF NOT EXISTS idx_leave_requests_created_at ON leave_requests(created_at DESC);

ALTER TABLE leave_requests ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leave_requests' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON leave_requests FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leave_requests' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON leave_requests FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leave_requests' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON leave_requests FOR UPDATE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'leave_requests' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON leave_requests FOR DELETE USING (true);
  END IF;
END $$;


-- =====================================================
-- 6. attendance_logs (출퇴근 로그)
--    Merged columns from:
--    - add_work_hours_columns.sql (work_hours, overtime_hours)
-- =====================================================
CREATE TABLE IF NOT EXISTS attendance_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  date TEXT NOT NULL,
  clock_in TEXT,
  clock_out TEXT,
  status TEXT NOT NULL CHECK (status IN ('정상', '지각', '결근', '휴가')),
  check_in_location_id UUID REFERENCES work_places(id),
  work_hours NUMERIC(4, 2),                 -- 실 근무시간 (시간 단위, 소수점 2자리)
  overtime_hours NUMERIC(4, 2),             -- 초과근무 시간 (시간 단위, 소수점 2자리)
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

DROP TRIGGER IF EXISTS update_attendance_logs_updated_at ON attendance_logs;
CREATE TRIGGER update_attendance_logs_updated_at
  BEFORE UPDATE ON attendance_logs
  FOR EACH ROW
  EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_attendance_logs_user_id ON attendance_logs(user_id);
CREATE INDEX IF NOT EXISTS idx_attendance_logs_date ON attendance_logs(date DESC);
CREATE INDEX IF NOT EXISTS idx_attendance_logs_status ON attendance_logs(status);
CREATE INDEX IF NOT EXISTS idx_attendance_logs_created_at ON attendance_logs(created_at DESC);

ALTER TABLE attendance_logs ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'attendance_logs' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON attendance_logs FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'attendance_logs' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON attendance_logs FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'attendance_logs' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON attendance_logs FOR UPDATE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'attendance_logs' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON attendance_logs FOR DELETE USING (true);
  END IF;
END $$;

COMMENT ON COLUMN attendance_logs.work_hours IS '실 근무시간 (시간 단위, 소수점 2자리)';
COMMENT ON COLUMN attendance_logs.overtime_hours IS '초과근무 시간 (시간 단위, 소수점 2자리)';


-- =====================================================
-- 7. overtime_requests (연장근로 신청)
-- =====================================================
CREATE TABLE IF NOT EXISTS overtime_requests (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  date TEXT NOT NULL,                        -- 연장근로 날짜 (YYYY-MM-DD)
  start_time TEXT NOT NULL,                  -- 연장근로 시작 시간 (HH:MM)
  end_time TEXT NOT NULL,                    -- 연장근로 종료 시간 (HH:MM)
  hours NUMERIC NOT NULL,                    -- 연장근로 시간
  reason TEXT NOT NULL,                      -- 연장근로 사유
  status TEXT NOT NULL DEFAULT '승인요청' CHECK (status IN ('승인요청', '승인', '반려')),
  rejection_reason TEXT,                     -- 반려 사유
  created_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW()),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT TIMEZONE('utc', NOW())
);

-- Dedicated trigger function for overtime_requests
CREATE OR REPLACE FUNCTION update_overtime_requests_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = TIMEZONE('utc', NOW());
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_update_overtime_requests_updated_at ON overtime_requests;
CREATE TRIGGER trigger_update_overtime_requests_updated_at
  BEFORE UPDATE ON overtime_requests
  FOR EACH ROW
  EXECUTE FUNCTION update_overtime_requests_updated_at();

CREATE INDEX IF NOT EXISTS idx_overtime_requests_user_id ON overtime_requests(user_id);
CREATE INDEX IF NOT EXISTS idx_overtime_requests_date ON overtime_requests(date);
CREATE INDEX IF NOT EXISTS idx_overtime_requests_status ON overtime_requests(status);

ALTER TABLE overtime_requests ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'overtime_requests' AND policyname = 'overtime_requests_select_policy') THEN
    CREATE POLICY "overtime_requests_select_policy" ON overtime_requests FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'overtime_requests' AND policyname = 'overtime_requests_insert_policy') THEN
    CREATE POLICY "overtime_requests_insert_policy" ON overtime_requests FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'overtime_requests' AND policyname = 'overtime_requests_update_policy') THEN
    CREATE POLICY "overtime_requests_update_policy" ON overtime_requests FOR UPDATE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'overtime_requests' AND policyname = 'overtime_requests_delete_policy') THEN
    CREATE POLICY "overtime_requests_delete_policy" ON overtime_requests FOR DELETE USING (true);
  END IF;
END $$;


-- =====================================================
-- 8. notices (공지사항)
-- =====================================================
CREATE TABLE IF NOT EXISTS notices (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title VARCHAR(200) NOT NULL,
  content TEXT NOT NULL,
  author_id UUID NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  is_important BOOLEAN DEFAULT false,        -- 중요 공지 여부
  view_count INTEGER DEFAULT 0,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT NOW(),
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT NOW()
);

-- Dedicated trigger function for notices
CREATE OR REPLACE FUNCTION update_notices_updated_at()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS trigger_notices_updated_at ON notices;
CREATE TRIGGER trigger_notices_updated_at
  BEFORE UPDATE ON notices
  FOR EACH ROW
  EXECUTE FUNCTION update_notices_updated_at();

CREATE INDEX IF NOT EXISTS idx_notices_created_at ON notices(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notices_author_id ON notices(author_id);
CREATE INDEX IF NOT EXISTS idx_notices_is_important ON notices(is_important);

COMMENT ON TABLE notices IS '공지사항 테이블';
COMMENT ON COLUMN notices.title IS '공지사항 제목';
COMMENT ON COLUMN notices.content IS '공지사항 내용';
COMMENT ON COLUMN notices.author_id IS '작성자 ID (employees 테이블 참조)';
COMMENT ON COLUMN notices.is_important IS '중요 공지 여부';
COMMENT ON COLUMN notices.view_count IS '조회수';


-- =====================================================
-- 9. kpi_settings (KPI 평가 항목 설정)
--    Merged columns from:
--    - 20260128_add_kpi_percentage_cumulative.sql (is_percentage, is_cumulative)
-- =====================================================
CREATE TABLE IF NOT EXISTS kpi_settings (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL CHECK (category IN ('company', 'team', 'personal')),
  department_id uuid REFERENCES departments(id) ON DELETE CASCADE,   -- 팀별/개인평가 시 부서 연결
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,       -- 개인평가 항목의 대상 직원
  name text NOT NULL,
  description text,
  target_value numeric,
  max_score integer,
  is_inverse boolean DEFAULT false,
  sort_order integer DEFAULT 0,
  sub_category text,
  monthly_targets jsonb,
  is_percentage boolean DEFAULT false,       -- % 값 여부 (예: 영업이익률, 달성률 등)
  is_cumulative boolean DEFAULT false,       -- 누계 계산 사용 여부
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_kpi_settings_category ON kpi_settings(category);
CREATE INDEX IF NOT EXISTS idx_kpi_settings_department ON kpi_settings(department_id);
CREATE INDEX IF NOT EXISTS idx_kpi_settings_employee ON kpi_settings(employee_id);

COMMENT ON COLUMN kpi_settings.is_percentage IS '% 값 여부 (예: 영업이익률, 달성률 등)';
COMMENT ON COLUMN kpi_settings.is_cumulative IS '누계 계산 사용 여부 (true면 월별 합산 대신 특수 계산)';


-- =====================================================
-- 10. kpi_company_actuals (회사/팀 KPI 월별 실적)
-- =====================================================
CREATE TABLE IF NOT EXISTS kpi_company_actuals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  setting_id uuid NOT NULL REFERENCES kpi_settings(id) ON DELETE CASCADE,
  year integer NOT NULL,
  month integer NOT NULL CHECK (month BETWEEN 1 AND 12),
  actual_value numeric NOT NULL,
  updated_by uuid REFERENCES employees(id),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(setting_id, year, month)
);

CREATE INDEX IF NOT EXISTS idx_kpi_company_actuals_year ON kpi_company_actuals(year, month);


-- =====================================================
-- 11. kpi_records (개인평가 점수)
-- =====================================================
CREATE TABLE IF NOT EXISTS kpi_records (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  setting_id uuid NOT NULL REFERENCES kpi_settings(id) ON DELETE CASCADE,
  year integer NOT NULL,
  self_score numeric,
  manager_score numeric,
  evaluated_by uuid REFERENCES employees(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(employee_id, setting_id, year)
);

CREATE INDEX IF NOT EXISTS idx_kpi_records_employee_year ON kpi_records(employee_id, year);


-- =====================================================
-- 12. evaluation_periods (평가 기간 설정)
-- =====================================================
CREATE TABLE IF NOT EXISTS evaluation_periods (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  year integer NOT NULL,
  title text NOT NULL,
  start_date date NOT NULL,
  end_date date NOT NULL,
  is_active boolean DEFAULT true,
  created_by uuid REFERENCES employees(id),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(year)
);

DROP TRIGGER IF EXISTS update_evaluation_periods_updated_at ON evaluation_periods;
CREATE TRIGGER update_evaluation_periods_updated_at
  BEFORE UPDATE ON evaluation_periods
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_evaluation_periods_year ON evaluation_periods(year);
CREATE INDEX IF NOT EXISTS idx_evaluation_periods_active ON evaluation_periods(is_active);

ALTER TABLE evaluation_periods ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_periods' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON evaluation_periods FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_periods' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON evaluation_periods FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_periods' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON evaluation_periods FOR UPDATE USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_periods' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON evaluation_periods FOR DELETE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_periods' AND policyname = 'Deny all for anon') THEN
    CREATE POLICY "Deny all for anon" ON evaluation_periods FOR ALL TO anon USING (false) WITH CHECK (false);
  END IF;
END $$;


-- =====================================================
-- 13. evaluation_items (평가 항목)
-- =====================================================
CREATE TABLE IF NOT EXISTS evaluation_items (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id uuid REFERENCES evaluation_periods(id) ON DELETE CASCADE,
  category text NOT NULL CHECK (category IN ('common', 'team', 'peer')),
  department_id uuid REFERENCES departments(id) ON DELETE CASCADE,
  item_name text NOT NULL,
  item_description text NOT NULL,
  max_score numeric DEFAULT 5,
  sort_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_evaluation_items_period ON evaluation_items(period_id);
CREATE INDEX IF NOT EXISTS idx_evaluation_items_category ON evaluation_items(category);
CREATE INDEX IF NOT EXISTS idx_evaluation_items_department ON evaluation_items(department_id);

ALTER TABLE evaluation_items ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_items' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON evaluation_items FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_items' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON evaluation_items FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_items' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON evaluation_items FOR UPDATE USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_items' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON evaluation_items FOR DELETE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_items' AND policyname = 'Deny all for anon') THEN
    CREATE POLICY "Deny all for anon" ON evaluation_items FOR ALL TO anon USING (false) WITH CHECK (false);
  END IF;
END $$;


-- =====================================================
-- 14. self_evaluations (본인/평가자 평가)
-- =====================================================
CREATE TABLE IF NOT EXISTS self_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id uuid REFERENCES evaluation_periods(id) ON DELETE CASCADE,
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  item_id uuid REFERENCES evaluation_items(id) ON DELETE CASCADE,
  self_score numeric CHECK (self_score >= 0 AND self_score <= 5),
  manager_score numeric CHECK (manager_score >= 0 AND manager_score <= 5),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(period_id, employee_id, item_id)
);

DROP TRIGGER IF EXISTS update_self_evaluations_updated_at ON self_evaluations;
CREATE TRIGGER update_self_evaluations_updated_at
  BEFORE UPDATE ON self_evaluations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_self_evaluations_employee ON self_evaluations(employee_id);
CREATE INDEX IF NOT EXISTS idx_self_evaluations_period ON self_evaluations(period_id);
CREATE INDEX IF NOT EXISTS idx_self_evaluations_item ON self_evaluations(item_id);

ALTER TABLE self_evaluations ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'self_evaluations' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON self_evaluations FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'self_evaluations' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON self_evaluations FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'self_evaluations' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON self_evaluations FOR UPDATE USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'self_evaluations' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON self_evaluations FOR DELETE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'self_evaluations' AND policyname = 'Deny all for anon') THEN
    CREATE POLICY "Deny all for anon" ON self_evaluations FOR ALL TO anon USING (false) WITH CHECK (false);
  END IF;
END $$;


-- =====================================================
-- 15. peer_evaluations (다면 평가)
-- =====================================================
CREATE TABLE IF NOT EXISTS peer_evaluations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id uuid REFERENCES evaluation_periods(id) ON DELETE CASCADE,
  evaluator_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  evaluatee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  item_id uuid REFERENCES evaluation_items(id) ON DELETE CASCADE,
  score numeric CHECK (score >= 0 AND score <= 5),
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(period_id, evaluator_id, evaluatee_id, item_id)
);

DROP TRIGGER IF EXISTS update_peer_evaluations_updated_at ON peer_evaluations;
CREATE TRIGGER update_peer_evaluations_updated_at
  BEFORE UPDATE ON peer_evaluations
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_peer_evaluations_evaluator ON peer_evaluations(evaluator_id);
CREATE INDEX IF NOT EXISTS idx_peer_evaluations_evaluatee ON peer_evaluations(evaluatee_id);
CREATE INDEX IF NOT EXISTS idx_peer_evaluations_period ON peer_evaluations(period_id);

ALTER TABLE peer_evaluations ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'peer_evaluations' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON peer_evaluations FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'peer_evaluations' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON peer_evaluations FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'peer_evaluations' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON peer_evaluations FOR UPDATE USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'peer_evaluations' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON peer_evaluations FOR DELETE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'peer_evaluations' AND policyname = 'Deny all for anon') THEN
    CREATE POLICY "Deny all for anon" ON peer_evaluations FOR ALL TO anon USING (false) WITH CHECK (false);
  END IF;
END $$;


-- =====================================================
-- 16. evaluation_status (평가 완료 상태)
-- =====================================================
CREATE TABLE IF NOT EXISTS evaluation_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  period_id uuid REFERENCES evaluation_periods(id) ON DELETE CASCADE,
  employee_id uuid REFERENCES employees(id) ON DELETE CASCADE,
  self_eval_completed boolean DEFAULT false,
  peer_eval_completed boolean DEFAULT false,
  manager_eval_completed boolean DEFAULT false,
  final_comment text,
  manager_comment text,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(period_id, employee_id)
);

DROP TRIGGER IF EXISTS update_evaluation_status_updated_at ON evaluation_status;
CREATE TRIGGER update_evaluation_status_updated_at
  BEFORE UPDATE ON evaluation_status
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_evaluation_status_employee ON evaluation_status(employee_id);
CREATE INDEX IF NOT EXISTS idx_evaluation_status_period ON evaluation_status(period_id);

ALTER TABLE evaluation_status ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_status' AND policyname = 'Enable read access for all users') THEN
    CREATE POLICY "Enable read access for all users" ON evaluation_status FOR SELECT USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_status' AND policyname = 'Enable insert access for all users') THEN
    CREATE POLICY "Enable insert access for all users" ON evaluation_status FOR INSERT WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_status' AND policyname = 'Enable update access for all users') THEN
    CREATE POLICY "Enable update access for all users" ON evaluation_status FOR UPDATE USING (true) WITH CHECK (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_status' AND policyname = 'Enable delete access for all users') THEN
    CREATE POLICY "Enable delete access for all users" ON evaluation_status FOR DELETE USING (true);
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'evaluation_status' AND policyname = 'Deny all for anon') THEN
    CREATE POLICY "Deny all for anon" ON evaluation_status FOR ALL TO anon USING (false) WITH CHECK (false);
  END IF;
END $$;


-- =====================================================
-- 17. task_categories (팀별 커스텀 카테고리)
-- =====================================================
CREATE TABLE IF NOT EXISTS task_categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  kind text NOT NULL CHECK (kind IN ('type', 'status')),
  label text NOT NULL,
  color text DEFAULT '',
  sort_order integer DEFAULT 0,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now(),
  UNIQUE(department_id, kind, label)
);

DROP TRIGGER IF EXISTS update_task_categories_updated_at ON task_categories;
CREATE TRIGGER update_task_categories_updated_at
  BEFORE UPDATE ON task_categories
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_task_categories_dept ON task_categories(department_id);

ALTER TABLE task_categories ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'task_categories' AND policyname = 'Allow all for service role') THEN
    CREATE POLICY "Allow all for service role" ON task_categories FOR ALL USING (true);
  END IF;
END $$;


-- =====================================================
-- 18. tasks (업무 항목)
-- =====================================================
CREATE TABLE IF NOT EXISTS tasks (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  assigned_to uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  created_by uuid NOT NULL REFERENCES employees(id),
  task_type text NOT NULL DEFAULT '주간',
  content text NOT NULL DEFAULT '',
  task_status text NOT NULL DEFAULT '대기',
  note text DEFAULT '',
  sort_order integer DEFAULT 0,
  completed_at timestamptz,
  created_at timestamptz DEFAULT now(),
  updated_at timestamptz DEFAULT now()
);

DROP TRIGGER IF EXISTS update_tasks_updated_at ON tasks;
CREATE TRIGGER update_tasks_updated_at
  BEFORE UPDATE ON tasks
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE INDEX IF NOT EXISTS idx_tasks_department ON tasks(department_id);
CREATE INDEX IF NOT EXISTS idx_tasks_assigned_sort ON tasks(assigned_to, sort_order);
CREATE INDEX IF NOT EXISTS idx_tasks_completed ON tasks(completed_at);

ALTER TABLE tasks ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'tasks' AND policyname = 'Allow all for service role') THEN
    CREATE POLICY "Allow all for service role" ON tasks FOR ALL USING (true);
  END IF;
END $$;


-- =====================================================
-- 19. task_member_orders (팀원 카드 표시 순서)
-- =====================================================
CREATE TABLE IF NOT EXISTS task_member_orders (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  department_id uuid NOT NULL REFERENCES departments(id) ON DELETE CASCADE,
  employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE,
  sort_order integer DEFAULT 0,
  UNIQUE(department_id, employee_id)
);

ALTER TABLE task_member_orders ENABLE ROW LEVEL SECURITY;

DO $$ BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_policies WHERE tablename = 'task_member_orders' AND policyname = 'Allow all for service role') THEN
    CREATE POLICY "Allow all for service role" ON task_member_orders FOR ALL USING (true);
  END IF;
END $$;


-- =====================================================
-- End of DGHR Unified Schema Setup
-- =====================================================
