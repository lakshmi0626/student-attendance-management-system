const test = require('node:test');
const assert = require('node:assert/strict');
const {
  normalizeGuardianContact,
  buildShortageNoticeDocument,
  formatGuardianContact
} = require('../src/guardian-service');

test('validates guardian contact payloads and rejects bad phone numbers', () => {
  const ok = normalizeGuardianContact({
    guardian_name: 'Ramesh Patel',
    relationship: 'father',
    email: 'RAMESH@EXAMPLE.COM',
    phone: '+91 9876543210'
  });
  assert.equal(ok.error, undefined);
  assert.equal(ok.value.relationship, 'FATHER');
  assert.equal(ok.value.email, 'ramesh@example.com');

  assert.ok(normalizeGuardianContact({
    guardian_name: 'Ramesh',
    relationship: 'FATHER',
    phone: '12'
  }).error);
});

test('generates formal attendance shortage notice document', () => {
  const doc = buildShortageNoticeDocument({
    studentName: 'Aarav Patel',
    rollNumber: 'CSE2401',
    className: 'Year 3 · A',
    departmentName: 'CSE',
    guardianName: 'Ramesh Patel',
    attendancePercentage: 62.5,
    threshold: 75,
    present: 15,
    conducted: 24,
    subjects: [
      { subjectName: 'DBMS', percentage: 60, present: 6, conducted: 10 },
      { subjectName: 'OS', percentage: 80, present: 8, conducted: 10 }
    ],
    customRemark: 'Meet HOD on Monday'
  });

  assert.match(doc.noticeSubject, /Aarav Patel \(CSE2401\) — 62.5%/);
  assert.match(doc.noticeBody, /Dear Ramesh Patel,/);
  assert.match(doc.noticeBody, /DBMS: 60%/);
  assert.doesNotMatch(doc.noticeBody, /OS: 80%/);
  assert.match(doc.noticeBody, /Meet HOD on Monday/);
  assert.equal(formatGuardianContact(null), null);
});
