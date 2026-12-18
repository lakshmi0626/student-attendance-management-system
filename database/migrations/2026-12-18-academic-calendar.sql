-- Institutional academic calendar, holidays, exam windows, and working Saturdays
-- Apply after database/schema.sql on an existing installation.
CREATE TABLE IF NOT EXISTS academic_events (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  title VARCHAR(150) NOT NULL,
  event_type ENUM('HOLIDAY','EXAM','EVENT','WORKING_SATURDAY') NOT NULL,
  start_date DATE NOT NULL,
  end_date DATE NOT NULL,
  department_id BIGINT NULL,
  affects_attendance BOOLEAN NOT NULL DEFAULT TRUE,
  description VARCHAR(1000) NULL,
  created_by BIGINT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_event_department FOREIGN KEY (department_id) REFERENCES departments(id) ON DELETE CASCADE,
  CONSTRAINT fk_event_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  CONSTRAINT chk_event_dates CHECK (end_date >= start_date),
  INDEX idx_event_date_range (start_date, end_date),
  INDEX idx_event_type_date (event_type, start_date),
  INDEX idx_event_department (department_id, start_date)
) ENGINE=InnoDB;
