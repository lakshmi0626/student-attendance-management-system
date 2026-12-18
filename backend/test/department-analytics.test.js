const test = require('node:test');
const assert = require('node:assert/strict');
const {
  buildDepartmentComparison,
  buildClassComparison,
  departmentComparisonToCsv
} = require('../src/department-analytics');

test('builds department comparison with health tiers and student bands', () => {
  const result = buildDepartmentComparison(
    [
      {
        department_id: 1,
        department_code: 'CSE',
        department_name: 'Computer Science',
        student_count: 60,
        faculty_count: 8,
        class_count: 2,
        sessions_conducted: 20,
        total_records: 100,
        present_records: 85,
        absent_records: 10,
        late_records: 5
      },
      {
        department_id: 2,
        department_code: 'ECE',
        department_name: 'Electronics',
        student_count: 45,
        faculty_count: 6,
        class_count: 1,
        sessions_conducted: 10,
        total_records: 50,
        present_records: 30,
        absent_records: 18,
        late_records: 2
      }
    ],
    [
      { department_id: 1, percentage: 88 },
      { department_id: 2, percentage: 70 },
      { department_id: 2, percentage: 55 }
    ]
  );

  assert.equal(result.summary.departmentCount, 2);
  assert.equal(result.summary.topDepartment, 'Computer Science');
  assert.equal(result.departments[0].healthTier, 'HEALTHY');
  assert.equal(result.departments[1].healthTier, 'CRITICAL');
  assert.equal(result.departments[1].studentBands.condonation, 1);
  assert.equal(result.departments[1].studentBands.detained, 1);

  const csv = departmentComparisonToCsv(result.departments);
  assert.match(csv, /"CSE","Computer Science"/);
});

test('builds class comparison and faculty coverage rows', () => {
  const result = buildClassComparison(
    [{
      class_id: 3,
      year_level: 3,
      section: 'A',
      academic_year: '2026-2027',
      department_name: 'CSE',
      student_count: 30,
      sessions_conducted: 12,
      total_records: 100,
      present_records: 80,
      absent_records: 15,
      late_records: 5
    }],
    [{
      faculty_id: 7,
      faculty_name: 'Dr. Priya',
      employee_code: 'FAC01',
      department_name: 'CSE',
      assigned_subjects: 2,
      weekly_timetable_slots: 6,
      sessions_conducted: 12,
      total_records: 100,
      present_records: 80
    }]
  );

  assert.equal(result.classes[0].className, 'Year 3 · A');
  assert.equal(result.classes[0].attendanceRate, 80);
  assert.equal(result.facultyCoverage[0].weeklyTimetableSlots, 6);
});
