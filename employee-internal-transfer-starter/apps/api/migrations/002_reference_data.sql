-- Reference data, the skills master list, and the Super Administrator who performs the first import.

INSERT INTO departments (code, name) VALUES
  ('RETAIL','Retail & Diverse'),('LIFESCIENCE','Lifescience'),('INSURANCE','Insurance'),('BFS','BFS'),
  ('DATALABS','Data Labs'),('CEOOFFICE','CEO Office'),('EMERGE','Emerge'),
  ('HR','Human Resources'),('FIN','Finance'),('IT','Information Technology'),('LEGAL','Legal'),('OPS','Operations')
ON CONFLICT (code) DO NOTHING;

INSERT INTO locations (code, name) VALUES
  ('NOIDA','Noida'),('AHMEDABAD','Ahmedabad'),('KOLKATA','Kolkata'),('BENGALURU','Bengaluru'),('HYDERABAD','Hyderabad'),
  ('PUNE','Pune'),('DELHI','Delhi'),('MUMBAI','Mumbai'),('CHENNAI','Chennai')
ON CONFLICT (code) DO NOTHING;

INSERT INTO job_roles (code, name) VALUES
  ('SOFTWARE_ENGINEER','Software Engineer'),('SENIOR_ENGINEER','Senior Engineer'),('LEAD_ENGINEER','Lead Engineer'),
  ('DATA_ENGINEER','Data Engineer'),('DATA_SCIENTIST','Data Scientist'),('BUSINESS_ANALYST','Business Analyst'),
  ('QA_ENGINEER','QA Engineer'),('PRODUCT_MANAGER','Product Manager'),('ENGINEERING_MANAGER','Engineering Manager'),
  ('PROJECT_MANAGER','Project Manager'),('HR_EXECUTIVE','HR Executive'),('HR_BUSINESS_PARTNER','HR Business Partner'),
  ('HR_VICE_PRESIDENT','HR Vice President'),('FINANCE_ANALYST','Finance Analyst'),('OPERATIONS_EXECUTIVE','Operations Executive'),
  ('LEGAL_COUNSEL','Legal Counsel'),('EXECUTIVE','Executive')
ON CONFLICT (code) DO NOTHING;

INSERT INTO skills (name, name_key) VALUES
  ('Java','java'),('Python','python'),('JavaScript','javascript'),('TypeScript','typescript'),('React','react'),
  ('Node.js','node.js'),('SQL','sql'),('PostgreSQL','postgresql'),('AWS','aws'),('Docker','docker'),
  ('Machine Learning','machine learning'),('Data Analysis','data analysis'),('Power BI','power bi'),('Testing','testing'),
  ('Project Management','project management'),('Communication','communication'),('Insurance Domain','insurance domain'),
  ('Banking Domain','banking domain'),('Life Science Domain','life science domain'),('Retail Domain','retail domain')
ON CONFLICT (name_key) DO NOTHING;

-- Local demo Super Administrator. In an integrated environment the hosting portal supplies identity.
INSERT INTO employees (employee_code, first_name, last_name, email, department_id, location_id, job_role_id,
                       employment_status, portal_user_id)
SELECT 'E900','Priya','Nair','priya.nair@example.com', d.id, l.id, r.id, 'ACTIVE', 'local-super-admin'
  FROM departments d, locations l, job_roles r
 WHERE d.code='IT' AND l.code='BENGALURU' AND r.code='OPERATIONS_EXECUTIVE'
ON CONFLICT (employee_code) DO NOTHING;

INSERT INTO portal_roles (employee_id, role)
SELECT id, 'SUPER_ADMIN' FROM employees WHERE employee_code='E900'
ON CONFLICT DO NOTHING;
