-- Additional organisational reference data required by the revised organisational mapping.
--
-- Departments, locations and job positions remain reference data owned by the organisation;
-- creating them through the portal stays out of scope (BRD §15). These rows extend the assessment
-- reference set so that HR, HRVP and organisation-level authority users can be represented, and so
-- that the worked example in the requirements (Kolkata / R&D / Software Engineer) is expressible.

INSERT INTO departments (code, name, status) VALUES
  ('RND', 'Research & Development', 'ACTIVE'),
  ('CS', 'Customer Success', 'ACTIVE'),
  ('PROD', 'Product Management', 'ACTIVE'),
  ('QA', 'Quality Assurance', 'ACTIVE')
ON CONFLICT (code) DO NOTHING;

INSERT INTO locations (code, name, status) VALUES
  ('NOIDA', 'Noida', 'ACTIVE'),
  ('AHM', 'Ahmedabad', 'ACTIVE')
ON CONFLICT (code) DO NOTHING;

INSERT INTO job_positions (code, name, status) VALUES
  ('SENIOR_MANAGER', 'Senior Manager', 'ACTIVE'),
  ('HR_BUSINESS_PARTNER', 'HR Business Partner', 'ACTIVE'),
  ('HR_VICE_PRESIDENT', 'HR Vice President', 'ACTIVE'),
  ('CHIEF_RESOURCING_OFFICER', 'Chief Resourcing Officer', 'ACTIVE'),
  ('QA_ENGINEER', 'QA Engineer', 'ACTIVE'),
  ('PRODUCT_MANAGER', 'Product Manager', 'ACTIVE'),
  ('SUPPORT_ENGINEER', 'Support Engineer', 'ACTIVE'),
  ('LEAD_ENGINEER', 'Lead Engineer', 'ACTIVE'),
  ('ACCOUNTANT', 'Accountant', 'ACTIVE'),
  ('LEGAL_COUNSEL', 'Legal Counsel', 'ACTIVE')
ON CONFLICT (code) DO NOTHING;
