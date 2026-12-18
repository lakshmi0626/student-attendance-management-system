-- Weekly class timetable and period schedule management
-- Apply after database/schema.sql on an existing installation.
CREATE TABLE IF NOT EXISTS timetable_slots (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  class_id BIGINT NOT NULL,
  subject_id BIGINT NOT NULL,
  faculty_id BIGINT NOT NULL,
  day_of_week ENUM('MON','TUE','WED','THU','FRI','SAT') NOT NULL,
  period_number TINYINT UNSIGNED NOT NULL,
  period_label VARCHAR(30) NOT NULL DEFAULT 'Regular',
  start_time TIME NOT NULL,
  end_time TIME NOT NULL,
  room_code VARCHAR(40) NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  CONSTRAINT fk_timetable_class FOREIGN KEY (class_id) REFERENCES classes(id) ON DELETE CASCADE,
  CONSTRAINT fk_timetable_subject FOREIGN KEY (subject_id) REFERENCES subjects(id) ON DELETE CASCADE,
  CONSTRAINT fk_timetable_faculty FOREIGN KEY (faculty_id) REFERENCES faculty(id) ON DELETE CASCADE,
  CONSTRAINT chk_timetable_period CHECK (period_number >= 1 AND period_number <= 10),
  CONSTRAINT chk_timetable_times CHECK (end_time > start_time),
  UNIQUE KEY uq_timetable_class_slot (class_id, day_of_week, period_number),
  UNIQUE KEY uq_timetable_faculty_slot (faculty_id, day_of_week, period_number),
  INDEX idx_timetable_class_day (class_id, day_of_week, is_active),
  INDEX idx_timetable_faculty_day (faculty_id, day_of_week, is_active),
  INDEX idx_timetable_room_day (room_code, day_of_week, period_number)
) ENGINE=InnoDB;
