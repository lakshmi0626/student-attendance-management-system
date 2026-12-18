-- In-app notifications and low-attendance alerts
-- Apply after database/schema.sql on an existing installation.
CREATE TABLE IF NOT EXISTS notifications (
  id BIGINT PRIMARY KEY AUTO_INCREMENT,
  user_id BIGINT NOT NULL,
  category ENUM('ATTENDANCE_ALERT','LEAVE_UPDATE','CORRECTION_UPDATE','INTERVENTION','ANNOUNCEMENT','TIMETABLE') NOT NULL,
  severity ENUM('INFO','WARNING','CRITICAL') NOT NULL DEFAULT 'INFO',
  title VARCHAR(160) NOT NULL,
  message VARCHAR(1000) NOT NULL,
  action_url VARCHAR(255) NULL,
  is_read BOOLEAN NOT NULL DEFAULT FALSE,
  read_at DATETIME NULL,
  created_by BIGINT NULL,
  created_at TIMESTAMP NOT NULL DEFAULT CURRENT_TIMESTAMP,
  CONSTRAINT fk_notification_user FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE,
  CONSTRAINT fk_notification_creator FOREIGN KEY (created_by) REFERENCES users(id) ON DELETE SET NULL,
  INDEX idx_notification_user_read (user_id, is_read, created_at),
  INDEX idx_notification_category (user_id, category, created_at)
) ENGINE=InnoDB;
