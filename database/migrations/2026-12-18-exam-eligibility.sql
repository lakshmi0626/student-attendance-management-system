-- Exam eligibility and condonation override decisions
-- Apply after database/schema.sql on an existing installation.
CREATE TABLE IF NOT EXISTS exam_eligibility_overrides (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  student_id BIGINT NOT NULL,
  subject_id BIGINT NOT NULL,
  academic_year VARCHAR(20) NOT NULL,
  decision ENUM('CONDONED','DETAINED','PROVISIONAL') NOT NULL,
  reason VARCHAR(500) NOT NULL,
  approved_by BIGINT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_eligibility_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_eligibility_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_eligibility_approver FOREIGN KEY (approved_by) REFERENCES users(id) ON DELETE SET NULL,
  UNIQUE KEY uq_eligibility_override (student_id, subject_id, academic_year),
  INDEX idx_eligibility_decision (decision, academic_year)
) ENGINE=InnoDB;
