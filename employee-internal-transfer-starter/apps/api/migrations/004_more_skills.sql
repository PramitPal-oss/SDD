-- More skills for the master list: DevOps, cloud, data, back-end, front-end and ways of working.
-- Safe to run again. A skill the Super Administrator already added or retired is left as it is.
INSERT INTO skills (name, name_key)
SELECT name, lower(name) FROM (VALUES
  -- DevOps and platform
  ('Kubernetes'),('Helm'),('Terraform'),('Ansible'),('Jenkins'),('GitHub Actions'),('GitLab CI'),('CI/CD'),('Git'),
  ('Linux'),('Shell Scripting'),('Nginx'),('Prometheus'),('Grafana'),('ELK Stack'),('Argo CD'),('Podman'),
  -- Cloud
  ('Azure'),('Google Cloud'),('Serverless'),('AWS Lambda'),
  -- Data stores and messaging
  ('Redis'),('MongoDB'),('MySQL'),('Oracle Database'),('Cassandra'),('Elasticsearch'),('Kafka'),('RabbitMQ'),
  -- Data and analytics
  ('Apache Spark'),('Airflow'),('Snowflake'),('Databricks'),('Tableau'),('Excel'),('Statistics'),('Deep Learning'),('NLP'),
  -- Back-end
  ('Spring Boot'),('Microservices'),('REST APIs'),('GraphQL'),('Go'),('C#'),('.NET'),('Kotlin'),('PHP'),('Django'),('FastAPI'),
  -- Front-end and mobile
  ('Angular'),('Vue.js'),('Next.js'),('HTML/CSS'),('Tailwind CSS'),('React Native'),('Flutter'),('Android'),('iOS'),
  -- Quality and security
  ('Selenium'),('Cypress'),('Playwright'),('Performance Testing'),('Cyber Security'),('OAuth / SSO'),
  -- Ways of working
  ('Agile / Scrum'),('Jira'),('Stakeholder Management'),('Business Analysis'),('UI/UX Design'),('Figma'),('Technical Writing')
) AS t(name)
ON CONFLICT (name_key) DO NOTHING;
