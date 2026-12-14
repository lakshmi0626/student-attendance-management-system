-- Attendance early-warning and student recovery plans
CREATE TABLE IF NOT EXISTS attendance_intervention_plans (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  student_id BIGINT NOT NULL,
  subject_id BIGINT NULL,
  created_by BIGINT NOT NULL,
  title VARCHAR(120) NOT NULL,
  reason VARCHAR(1000) NOT NULL,
  target_percentage DECIMAL(5,2) NOT NULL DEFAULT 75.00,
  due_date DATE NOT NULL,
  action_items JSON NOT NULL,
  status ENUM('ACTIVE','COMPLETED','CANCELLED') NOT NULL DEFAULT 'ACTIVE',
  faculty_note VARCHAR(500) NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_intervention_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_intervention_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE SET NULL,
  CONSTRAINT fk_intervention_creator FOREIGN KEY (created_by) REFERENCES faculty(id) ON DELETE CASCADE,
  CONSTRAINT chk_intervention_target CHECK (target_percentage >= 75 AND target_percentage <= 100),
  INDEX idx_intervention_student_status (student_id,status,due_date),
  INDEX idx_intervention_subject_status (subject_id,status),
  INDEX idx_intervention_creator (created_by,created_at)
) ENGINE=InnoDB;
