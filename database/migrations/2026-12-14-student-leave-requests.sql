-- Student leave management workflow
CREATE TABLE IF NOT EXISTS student_leave_requests (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  student_id BIGINT NOT NULL,
  leave_type ENUM('SICK','PERSONAL','FAMILY','OFFICIAL','OTHER') NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  working_days SMALLINT UNSIGNED NOT NULL DEFAULT 0,
  reason VARCHAR(1000) NOT NULL,
  status ENUM('PENDING','APPROVED','REJECTED','CANCELLED') NOT NULL DEFAULT 'PENDING',
  reviewed_by BIGINT NULL,
  reviewer_note VARCHAR(500) NULL,
  reviewed_at DATETIME NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_leave_student FOREIGN KEY (student_id) REFERENCES students(id) ON DELETE CASCADE,
  CONSTRAINT fk_leave_reviewer FOREIGN KEY (reviewed_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_leave_date_order CHECK (end_date >= start_date),
  INDEX idx_leave_student_dates (student_id, start_date, end_date),
  INDEX idx_leave_status_dates (status, start_date, end_date),
  INDEX idx_leave_reviewer (reviewed_by, reviewed_at)
) ENGINE=InnoDB;
