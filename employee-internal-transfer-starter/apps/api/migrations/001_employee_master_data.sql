CREATE EXTENSION IF NOT EXISTS pgcrypto;

CREATE TABLE IF NOT EXISTS departments (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code varchar(50) NOT NULL UNIQUE, name varchar(150) NOT NULL, status varchar(20) NOT NULL DEFAULT 'ACTIVE');
CREATE TABLE IF NOT EXISTS locations (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code varchar(50) NOT NULL UNIQUE, name varchar(150) NOT NULL, status varchar(20) NOT NULL DEFAULT 'ACTIVE');
CREATE TABLE IF NOT EXISTS job_positions (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code varchar(50) NOT NULL UNIQUE, name varchar(150) NOT NULL, status varchar(20) NOT NULL DEFAULT 'ACTIVE');
CREATE TABLE IF NOT EXISTS roles (id uuid PRIMARY KEY DEFAULT gen_random_uuid(), code varchar(50) NOT NULL UNIQUE, name varchar(100) NOT NULL);
INSERT INTO roles (code, name) VALUES ('EMPLOYEE', 'Employee') ON CONFLICT (code) DO NOTHING;

CREATE TABLE IF NOT EXISTS employees (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(), employee_code varchar(50) NOT NULL UNIQUE,
  first_name varchar(100) NOT NULL, last_name varchar(100) NOT NULL, email varchar(254) NOT NULL UNIQUE,
  department_id uuid NOT NULL REFERENCES departments(id), location_id uuid NOT NULL REFERENCES locations(id),
  job_position_id uuid NOT NULL REFERENCES job_positions(id), manager_employee_id uuid REFERENCES employees(id),
  employment_status varchar(20) NOT NULL CHECK (employment_status IN ('ACTIVE','INACTIVE','ON_LEAVE')),
  created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT employee_cannot_manage_self CHECK (manager_employee_id IS NULL OR manager_employee_id <> id)
);
CREATE TABLE IF NOT EXISTS employee_roles (employee_id uuid NOT NULL REFERENCES employees(id) ON DELETE CASCADE, role_id uuid NOT NULL REFERENCES roles(id), PRIMARY KEY (employee_id, role_id));
CREATE INDEX IF NOT EXISTS employees_department_idx ON employees(department_id);
CREATE INDEX IF NOT EXISTS employees_location_idx ON employees(location_id);
CREATE INDEX IF NOT EXISTS employees_job_position_idx ON employees(job_position_id);
CREATE INDEX IF NOT EXISTS employees_manager_idx ON employees(manager_employee_id);
CREATE INDEX IF NOT EXISTS employees_status_idx ON employees(employment_status);
