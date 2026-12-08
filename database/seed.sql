-- Idempotent sample dataset for local development and testing
-- Demo password for seeded faculty/student accounts: Demo@12345

USE student_attendance;

INSERT IGNORE INTO departments (name, code) VALUES
  ('Computer Science and Engineering', 'CSE'),
  ('Electronics and Communication', 'ECE');

INSERT IGNORE INTO classes (department_id, year_level, section, academic_year)
SELECT id, 3, 'A', '2026-2027' FROM departments WHERE code = 'CSE';

INSERT IGNORE INTO classes (department_id, year_level, section, academic_year)
SELECT id, 2, 'B', '2026-2027' FROM departments WHERE code = 'ECE';

INSERT IGNORE INTO subjects (department_id, code, name, semester)
SELECT id, 'CS301', 'Database Management Systems', 5 FROM departments WHERE code = 'CSE';

INSERT IGNORE INTO subjects (department_id, code, name, semester)
SELECT id, 'CS302', 'Operating Systems', 5 FROM departments WHERE code = 'CSE';

INSERT IGNORE INTO subjects (department_id, code, name, semester)
SELECT id, 'EC201', 'Digital Signal Processing', 4 FROM departments WHERE code = 'ECE';

-- Seeded users (password: Demo@12345)
INSERT IGNORE INTO users (name, email, password_hash, role) VALUES
  ('Dr. Priya Sharma', 'priya.faculty@college.edu', '$2a$12$UOrLyBOz/OTOS6bWkbMaO.NwgLArTM4e1sT5tQs/PHhaHYfG3Zzgi', 'FACULTY'),
  ('Aarav Patel', 'aarav.student@college.edu', '$2a$12$UOrLyBOz/OTOS6bWkbMaO.NwgLArTM4e1sT5tQs/PHhaHYfG3Zzgi', 'STUDENT'),
  ('Diya Nair', 'diya.student@college.edu', '$2a$12$UOrLyBOz/OTOS6bWkbMaO.NwgLArTM4e1sT5tQs/PHhaHYfG3Zzgi', 'STUDENT');

INSERT IGNORE INTO faculty (user_id, employee_code, department_id, phone)
SELECT u.id, 'FAC-CSE-001', d.id, '9876543210'
FROM users u, departments d
WHERE u.email = 'priya.faculty@college.edu' AND d.code = 'CSE';

INSERT IGNORE INTO students (user_id, roll_number, department_id, class_id, phone)
SELECT u.id, 'CSE2401', d.id, c.id, '9876500001'
FROM users u, departments d, classes c
WHERE u.email = 'aarav.student@college.edu'
  AND d.code = 'CSE'
  AND c.department_id = d.id AND c.year_level = 3 AND c.section = 'A';

INSERT IGNORE INTO students (user_id, roll_number, department_id, class_id, phone)
SELECT u.id, 'CSE2402', d.id, c.id, '9876500002'
FROM users u, departments d, classes c
WHERE u.email = 'diya.student@college.edu'
  AND d.code = 'CSE'
  AND c.department_id = d.id AND c.year_level = 3 AND c.section = 'A';

INSERT IGNORE INTO faculty_assignments (faculty_id, class_id, subject_id)
SELECT f.id, c.id, s.id
FROM faculty f
JOIN departments d ON d.id = f.department_id
JOIN classes c ON c.department_id = d.id AND c.year_level = 3 AND c.section = 'A'
JOIN subjects s ON s.code = 'CS301'
WHERE f.employee_code = 'FAC-CSE-001';

INSERT IGNORE INTO attendance_sessions (class_id, subject_id, faculty_id, session_date, period_label)
SELECT c.id, s.id, f.id, CURDATE(), 'Period 1'
FROM faculty f
JOIN departments d ON d.id = f.department_id
JOIN classes c ON c.department_id = d.id AND c.year_level = 3 AND c.section = 'A'
JOIN subjects s ON s.code = 'CS301'
WHERE f.employee_code = 'FAC-CSE-001';

INSERT IGNORE INTO attendance (session_id, student_id, status, marked_by)
SELECT x.id, st.id, CASE WHEN st.roll_number = 'CSE2401' THEN 'PRESENT' ELSE 'LATE' END, f.id
FROM attendance_sessions x
JOIN faculty f ON f.id = x.faculty_id
JOIN students st ON st.class_id = x.class_id
WHERE f.employee_code = 'FAC-CSE-001' AND x.period_label = 'Period 1';
