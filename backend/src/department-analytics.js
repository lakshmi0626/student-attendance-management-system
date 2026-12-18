/**
 * Department, class, and faculty coverage analytics aggregation helpers.
 */

function toInt(value, fallback = 0) {
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function percentage(part, total) {
  if (!total || total <= 0) return 0;
  return Math.round((part / total) * 1000) / 10;
}

/**
 * Summarize department-level attendance, health tier, and student counts.
 */
function buildDepartmentComparison(deptRows = [], studentBandRows = []) {
  const bandsByDept = new Map();
  for (const row of studentBandRows) {
    const deptId = Number(row.department_id);
    if (!bandsByDept.has(deptId)) {
      bandsByDept.set(deptId, { eligible: 0, condonation: 0, detained: 0 });
    }
    const bucket = bandsByDept.get(deptId);
    const pct = Number(row.percentage || 0);
    if (pct >= 75) bucket.eligible += 1;
    else if (pct >= 65) bucket.condonation += 1;
    else bucket.detained += 1;
  }

  const departments = deptRows.map(row => {
    const id = Number(row.department_id);
    const conducted = toInt(row.total_records);
    const present = toInt(row.present_records);
    const absent = toInt(row.absent_records);
    const late = toInt(row.late_records);
    const rate = percentage(present, conducted);
    const bands = bandsByDept.get(id) || { eligible: 0, condonation: 0, detained: 0 };

    return {
      departmentId: id,
      departmentCode: row.department_code,
      departmentName: row.department_name,
      studentCount: toInt(row.student_count),
      facultyCount: toInt(row.faculty_count),
      classCount: toInt(row.class_count),
      sessionsConducted: toInt(row.sessions_conducted),
      totalRecords: conducted,
      presentRecords: present,
      absentRecords: absent,
      lateRecords: late,
      attendanceRate: rate,
      healthTier: rate >= 75 ? 'HEALTHY' : rate >= 65 ? 'WATCH' : 'CRITICAL',
      studentBands: bands
    };
  });

  departments.sort((a, b) => b.attendanceRate - a.attendanceRate || a.departmentName.localeCompare(b.departmentName));

  const totalSessions = departments.reduce((sum, d) => sum + d.sessionsConducted, 0);
  const totalRecords = departments.reduce((sum, d) => sum + d.totalRecords, 0);
  const totalPresent = departments.reduce((sum, d) => sum + d.presentRecords, 0);

  return {
    summary: {
      departmentCount: departments.length,
      totalSessions,
      overallAttendanceRate: percentage(totalPresent, totalRecords),
      topDepartment: departments[0] ? departments[0].departmentName : null,
      lowestDepartment: departments.length ? departments[departments.length - 1].departmentName : null
    },
    departments
  };
}

/**
 * Summarize class-level attendance and faculty timetable-vs-conducted coverage.
 */
function buildClassComparison(classRows = [], facultyCoverageRows = []) {
  const classes = classRows.map(row => {
    const total = toInt(row.total_records);
    const present = toInt(row.present_records);
    return {
      classId: Number(row.class_id),
      className: `Year ${row.year_level} · ${row.section}`,
      academicYear: row.academic_year,
      departmentName: row.department_name,
      studentCount: toInt(row.student_count),
      sessionsConducted: toInt(row.sessions_conducted),
      attendanceRate: percentage(present, total),
      present,
      absent: toInt(row.absent_records),
      late: toInt(row.late_records)
    };
  });

  const facultyCoverage = facultyCoverageRows.map(row => {
    const weeklySlots = toInt(row.weekly_timetable_slots);
    const sessionsConducted = toInt(row.sessions_conducted);
    return {
      facultyId: Number(row.faculty_id),
      facultyName: row.faculty_name,
      employeeCode: row.employee_code,
      departmentName: row.department_name,
      assignedSubjects: toInt(row.assigned_subjects),
      weeklyTimetableSlots: weeklySlots,
      sessionsConducted,
      attendanceRate: percentage(toInt(row.present_records), toInt(row.total_records))
    };
  });

  return { classes, facultyCoverage };
}

/**
 * Export department comparison metrics as CSV.
 */
function departmentComparisonToCsv(departments = []) {
  const headers = [
    'departmentCode',
    'departmentName',
    'studentCount',
    'facultyCount',
    'classCount',
    'sessionsConducted',
    'attendanceRate',
    'healthTier'
  ];
  const esc = v => `"${String(v ?? '').replaceAll('"', '""')}"`;
  return [
    headers.join(','),
    ...departments.map(d => headers.map(h => esc(d[h])).join(','))
  ].join('\n');
}

module.exports = {
  buildDepartmentComparison,
  buildClassComparison,
  departmentComparisonToCsv
};
