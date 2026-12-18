-- Student guardian contacts and attendance shortage notice dispatch log
-- Apply after database/schema.sql on an existing installation.
CREATE TABLE IF NOT EXISTS student_guardians (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  student_id BIGINT NOT NULL UNIQUE,
  guardian_name VARCHAR(150) NOT NULL,
  relationship ENUM('FATHER','MOTHER','GUARDIAN') NOT NULL DEFAULT 'GUARDIAN',
  email VARCHAR(190) NULL,
  phone VARCHAR(25) NOT NULL,
  notify_on_shortage BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_guardian_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS guardian_notice_logs (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  student_id BIGINT NOT NULL,
  guardian_id BIGINT NULL,
  attendance_percentage DECIMAL(5,2) NOT NULL,
  threshold DECIMAL(5,2) NOT NULL DEFAULT 75.00,
  notice_subject VARCHAR(200) NOT NULL,
  notice_body TEXT NOT NULL,
  sent_by BIGINT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notice_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_notice_guardian FOREIGN KEY (guardian_id) REFERENCES student_guardians(id) ON DELETE SET NULL,
  CONSTRAINT fk_notice_sender FOREIGN KEY (sent_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_notice_student_created (student_id, created_at)
) ENGINE=InnoDB;
