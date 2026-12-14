-- Attendance correction workflow
-- Apply after database/schema.sql on an existing installation.
CREATE TABLE IF NOT EXISTS attendance_correction_requests (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  attendance_id BIGINT NOT NULL,
  student_id BIGINT NOT NULL,
  requested_status ENUM('PRESENT','LATE') NOT NULL,
  reason VARCHAR(500) NOT NULL,
  status ENUM('PENDING','APPROVED','REJECTED') NOT NULL DEFAULT 'PENDING',
  reviewed_by BIGINT NULL,
  reviewer_note VARCHAR(500) NULL,
  reviewed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_correction_attendance
    FOREIGN KEY (attendance_id) REFERENCES attendance(id) ON DELETE CASCADE,
  CONSTRAINT fk_correction_student
    FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_correction_reviewer
    FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_correction_student_created (student_id, created_at),
  INDEX idx_correction_status_created (status, created_at),
  INDEX idx_correction_attendance_status (attendance_id, status)
) ENGINE=InnoDB;
