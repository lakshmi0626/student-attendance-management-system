-- Attendance change history tracking for auditability across manual updates, corrections, and check-ins
-- Apply after database/schema.sql on an existing installation.
CREATE TABLE IF NOT EXISTS attendance_change_history (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  attendance_id BIGINT NULL,
  session_id BIGINT NOT NULL,
  student_id BIGINT NOT NULL,
  previous_status ENUM('PRESENT','ABSENT','LATE') NULL,
  new_status ENUM('PRESENT','ABSENT','LATE') NOT NULL,
  change_source ENUM('FACULTY_MARK','CORRECTION_APPROVAL','SELF_CHECKIN') NOT NULL DEFAULT 'FACULTY_MARK',
  changed_by_user_id BIGINT NULL,
  note VARCHAR(300) NULL,
  changed_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_ach_attendance FOREIGN KEY (attendance_id) REFERENCES attendance(id) ON DELETE SET NULL,
  CONSTRAINT fk_ach_session FOREIGN KEY (session_id) REFERENCES attendance_sessions(id) ON DELETE CASCADE,
  CONSTRAINT fk_ach_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_ach_user FOREIGN KEY (changed_by_user_id) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_ach_student_time (student_id, changed_at),
  INDEX idx_ach_session_time (session_id, changed_at)
) ENGINE=InnoDB;
