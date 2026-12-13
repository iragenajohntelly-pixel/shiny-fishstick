CREATE DATABASE IF NOT EXISTS kora_control_room
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE kora_control_room;

CREATE TABLE IF NOT EXISTS users (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  name VARCHAR(80) NOT NULL,
  email VARCHAR(254) NOT NULL,
  password_hash VARCHAR(255) NOT NULL,
  preferred_language ENUM('kin', 'en') NOT NULL DEFAULT 'kin',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_users_email (email)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sessions (
  token_hash CHAR(64) NOT NULL PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  expires_at BIGINT UNSIGNED NOT NULL,
  KEY idx_sessions_expiration (expires_at),
  CONSTRAINT fk_sessions_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS categories (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  name_en VARCHAR(120) NOT NULL,
  name_kin VARCHAR(180) NOT NULL
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS service_catalogue (
  id VARCHAR(40) NOT NULL PRIMARY KEY,
  category_id VARCHAR(40) NOT NULL,
  title_en VARCHAR(200) NOT NULL,
  title_kin VARCHAR(250) NOT NULL,
  requirements_en TEXT NOT NULL,
  requirements_kin TEXT NOT NULL,
  fee_rwf BIGINT UNSIGNED NOT NULL,
  processing_days INT UNSIGNED NOT NULL,
  irembo_url VARCHAR(500) NOT NULL,
  verification_status ENUM('unverified', 'verified') NOT NULL DEFAULT 'unverified',
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_service_category (category_id),
  CONSTRAINT fk_service_category FOREIGN KEY (category_id) REFERENCES categories(id)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS service_activity (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  service_id VARCHAR(40) NOT NULL,
  action ENUM('irembo_link_opened') NOT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  KEY idx_service_activity_user_created (user_id, created_at),
  CONSTRAINT fk_activity_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_activity_service FOREIGN KEY (service_id) REFERENCES service_catalogue(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS financial_entries (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  entry_date DATE NOT NULL,
  revenue DECIMAL(15,2) UNSIGNED NOT NULL,
  expenses DECIMAL(15,2) UNSIGNED NOT NULL,
  notes VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_financial_user_date (user_id, entry_date),
  CONSTRAINT fk_financial_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS sales_opportunities (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  value_rwf DECIMAL(15,2) UNSIGNED NOT NULL,
  stage ENUM('lead', 'qualified', 'proposal', 'won', 'lost') NOT NULL DEFAULT 'lead',
  expected_close_date DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_sales_user_stage_date (user_id, stage, expected_close_date),
  CONSTRAINT fk_sales_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS operational_tasks (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  status ENUM('planned', 'in_progress', 'done') NOT NULL DEFAULT 'planned',
  due_date DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_operations_user_status_date (user_id, status, due_date),
  CONSTRAINT fk_operations_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS team_records (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  role VARCHAR(100) NOT NULL,
  progress TINYINT UNSIGNED NOT NULL,
  period_start DATE NOT NULL,
  notes VARCHAR(500) NOT NULL DEFAULT '',
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_team_user_period (user_id, period_start),
  CONSTRAINT fk_team_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS growth_goals (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  user_id BIGINT UNSIGNED NOT NULL,
  title VARCHAR(160) NOT NULL,
  target_revenue_rwf DECIMAL(15,2) UNSIGNED NULL,
  progress TINYINT UNSIGNED NOT NULL,
  due_date DATE NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  KEY idx_growth_user_due_date (user_id, due_date),
  CONSTRAINT fk_growth_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS master_class_registrations (
  id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT PRIMARY KEY,
  full_name VARCHAR(100) NOT NULL,
  email VARCHAR(254) NOT NULL,
  phone VARCHAR(30) NOT NULL DEFAULT '',
  experience_level ENUM('beginner', 'intermediate', 'advanced') NOT NULL,
  learning_interests VARCHAR(500) NOT NULL,
  learning_goals VARCHAR(600) NOT NULL DEFAULT '',
  consent_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  submitted_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  UNIQUE KEY uq_master_class_email (email),
  KEY idx_master_class_submitted (submitted_at)
) ENGINE=InnoDB;

INSERT INTO categories (id, name_en, name_kin) VALUES
  ('GOV_CIVIL', 'Civil Status & Identification', 'Ibyerekeye irangamimerere n’indangamuntu'),
  ('JUSTICE', 'Justice & Legal Affairs', 'Ubutabera n’amategeko'),
  ('TRANSPORT', 'Transport & Vehicles', 'Ibinyabiziga n’ingendo'),
  ('LAND', 'Land Registration', 'Ibyerekeye ubutaka')
ON DUPLICATE KEY UPDATE name_en = VALUES(name_en), name_kin = VALUES(name_kin);

INSERT INTO service_catalogue (
  id, category_id, title_en, title_kin, requirements_en, requirements_kin,
  fee_rwf, processing_days, irembo_url, verification_status
) VALUES
  ('SRV_CRIM_01', 'JUSTICE', 'Criminal Record Certificate', 'Icyemezo cy’uko umuntu atahamwe n’icyaha',
   'Valid National ID or Passport; phone number or email.', 'Indangamuntu cyangwa pasiporo yemewe; nomero ya telefone cyangwa imeli.',
   1200, 1, 'https://irembo.gov.rw/home/citizen/all_services', 'unverified'),
  ('SRV_BIRTH_01', 'GOV_CIVIL', 'Birth Certificate', 'Icyemezo cy’amavuko',
   'Child details; National ID numbers of parents.', 'Amakuru y’umwana; nomero z’indangamuntu z’ababyeyi.',
   500, 1, 'https://irembo.gov.rw/home/citizen/all_services', 'unverified'),
  ('SRV_DRIVE_PROV', 'TRANSPORT', 'Provisional Driving License Exam', 'Ikizamini cy’uruhushya rw’agateganyo rwo gutwara ibinyabiziga',
   'Age 18+; National ID card; valid phone number.', 'Kuba ufite nibura imyaka 18; indangamuntu; nomero ya telefone ikora.',
   5000, 1, 'https://irembo.gov.rw/home/citizen/all_services', 'unverified'),
  ('SRV_DRIVE_PERM', 'TRANSPORT', 'Permanent Driving License Registration', 'Kwiyandikisha ku ruhushya rwa burundu rwo gutwara ibinyabiziga',
   'Passed provisional test record; passport photo metadata.', 'Icyemezo cy’uko watsinze ikizamini cy’agateganyo; amakuru ajyanye n’ifoto ya pasiporo.',
   50000, 14, 'https://irembo.gov.rw/home/citizen/all_services', 'unverified'),
  ('SRV_LAND_TRANS', 'LAND', 'Voluntary Land Title Transfer', 'Ihererekanya ry’uburenganzira ku butaka ku bushake',
   'Unique UPI number; National ID of both buyer and seller.', 'Nomero yihariye y’ubutaka (UPI); indangamuntu z’umuguzi n’ugurisha.',
   27000, 7, 'https://irembo.gov.rw/home/citizen/all_services', 'unverified')
ON DUPLICATE KEY UPDATE
  category_id = VALUES(category_id),
  title_en = VALUES(title_en),
  title_kin = VALUES(title_kin),
  requirements_en = VALUES(requirements_en),
  requirements_kin = VALUES(requirements_kin),
  fee_rwf = VALUES(fee_rwf),
  processing_days = VALUES(processing_days),
  irembo_url = VALUES(irembo_url),
  verification_status = VALUES(verification_status);
