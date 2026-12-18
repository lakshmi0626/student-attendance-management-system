-- Timed session check-in codes for self-service attendance marking
-- Apply after database/schema.sql on an existing installation.
CREATE TABLE IF NOT EXISTS attendance_checkin_tokens (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  session_id BIGINT NOT NULL,
  class_id BIGINT NOT NULL,
  subject_id BIGINT NOT NULL,
  faculty_id BIGINT NOT NULL,
  token_code VARCHAR(12) NOT NULL,
  expires_at DATETIME NOT NULL,
  grace_minutes TINYINT UNSIGNED NOT NULL DEFAULT 10,
  is_closed BOOLEAN NOT NULL DEFAULT FALSE,
  note VARCHAR(200) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_checkin_session FOREIGN KEY (session_id) REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_checkin_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_checkin_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_checkin_faculty FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE,
  UNIQUE KEY uq_checkin_token_code (token_code),
  INDEX idx_checkin_faculty_created (faculty_id, created_at),
  INDEX idx_checkin_active_expiry (is_closed, expires_at)
) ENGINE=InnoDB;
