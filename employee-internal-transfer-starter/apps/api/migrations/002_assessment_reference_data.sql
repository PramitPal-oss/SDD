INSERT INTO departments (code, name, status) VALUES
  ('ENG', 'Engineering', 'ACTIVE'),
  ('HR', 'Human Resources', 'ACTIVE'),
  ('FIN', 'Finance', 'ACTIVE'),
  ('OPS', 'Operations', 'ACTIVE'),
  ('SALES', 'Sales', 'ACTIVE'),
  ('MKT', 'Marketing', 'ACTIVE'),
  ('IT', 'Information Technology', 'ACTIVE'),
  ('LEGAL', 'Legal', 'ACTIVE')
ON CONFLICT (code) DO NOTHING;

INSERT INTO locations (code, name, status) VALUES
  ('KOL', 'Kolkata', 'ACTIVE'),
  ('BLR', 'Bengaluru', 'ACTIVE'),
  ('HYD', 'Hyderabad', 'ACTIVE'),
  ('PUNE', 'Pune', 'ACTIVE'),
  ('DEL', 'Delhi', 'ACTIVE'),
  ('MUM', 'Mumbai', 'ACTIVE'),
  ('CHN', 'Chennai', 'ACTIVE')
ON CONFLICT (code) DO NOTHING;

INSERT INTO job_positions (code, name, status) VALUES
  ('SOFTWARE_ENGINEER', 'Software Engineer', 'ACTIVE'),
  ('SENIOR_ENGINEER', 'Senior Engineer', 'ACTIVE'),
  ('ANALYST', 'Analyst', 'ACTIVE'),
  ('MANAGER', 'Manager', 'ACTIVE'),
  ('HR_EXECUTIVE', 'HR Executive', 'ACTIVE'),
  ('FINANCE_ANALYST', 'Finance Analyst', 'ACTIVE'),
  ('OPERATIONS_EXECUTIVE', 'Operations Executive', 'ACTIVE'),
  ('SALES_EXECUTIVE', 'Sales Executive', 'ACTIVE')
ON CONFLICT (code) DO NOTHING;
