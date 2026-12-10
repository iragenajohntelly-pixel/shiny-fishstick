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
