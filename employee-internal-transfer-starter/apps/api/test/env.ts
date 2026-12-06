// Tests use their own database so the demo data is never touched.
process.env.NODE_ENV = 'test';
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL
  ?? 'postgresql://employee_transfer:employee_transfer@localhost:5432/employee_transfer_test';
process.env.PORTAL_SESSION_AUTH_ENABLED = 'true';
