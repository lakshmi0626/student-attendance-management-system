const test = require('node:test');
const assert = require('node:assert/strict');
const {
  parseCsvText,
  validateStudentImportCsv,
  generateStudentCsvTemplate
} = require('../src/bulk-import');

test('parses RFC-4180 CSV text including quoted fields and escaped quotes', () => {
  const rows = parseCsvText('name,email\n"Patel, Aarav",aarav@college.edu\n"Diya ""D"" Nair",diya@college.edu\n');
  assert.equal(rows.length, 3);
  assert.equal(rows[1][0], 'Patel, Aarav');
  assert.equal(rows[2][0], 'Diya "D" Nair');
});

test('validates student CSV rows, matches classes, and flags duplicates or missing classes', () => {
  const departments = [{ id: 1, code: 'CSE', name: 'Computer Science' }];
  const classes = [{ id: 10, department_id: 1, year_level: 3, section: 'A' }];

  const csv = [
    'name,email,roll_number,department_code,year_level,section,phone',
    'Kiran Reddy,kiran@college.edu,CSE2403,CSE,3,A,9876543210',
    'Duplicate Email,kiran@college.edu,CSE2404,CSE,3,A,9876543211',
    'Unknown Class,bad@college.edu,CSE2405,CSE,4,Z,'
  ].join('\n');

  const result = validateStudentImportCsv(csv, departments, classes, 'Student@123');
  assert.equal(result.error, undefined);
  assert.equal(result.value.totalRows, 3);
  assert.equal(result.value.validCount, 1);
  assert.equal(result.value.invalidCount, 2);
  assert.equal(result.value.validRows[0].classId, 10);
  assert.match(result.value.invalidRows[0].errors.join(' '), /Duplicate email/);
  assert.match(result.value.invalidRows[1].errors.join(' '), /No class found/);
});

test('generates valid CSV template', () => {
  const template = generateStudentCsvTemplate();
  assert.match(template, /^name,email,roll_number,department_code,year_level,section,phone,password/);
});
