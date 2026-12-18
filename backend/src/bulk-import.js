/**
 * Pure-JS RFC-4180 CSV parser and bulk student enrollment validator.
 */

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const MAX_IMPORT_ROWS = 500;

const REQUIRED_COLUMNS = Object.freeze([
  'name',
  'email',
  'roll_number',
  'department_code',
  'year_level',
  'section'
]);

/**
 * Parse CSV text into an array of string arrays, respecting quoted cells and escaped quotes.
 */
function parseCsvText(csvText) {
  if (typeof csvText !== 'string') return [];
  const text = csvText.replace(/^\uFEFF/, '');
  const rows = [];
  let row = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    const next = text[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  if (cell.length > 0 || row.length > 0) {
    row.push(cell.trim());
    rows.push(row);
  }

  return rows.filter(r => r.some(val => val !== ''));
}

function normalizeHeader(header) {
  return String(header || '')
    .trim()
    .toLowerCase()
    .replace(/[\s-]+/g, '_');
}

/**
 * Validate raw CSV text for bulk student import against known departments and classes.
 */
function validateStudentImportCsv(csvText, departments = [], classes = [], defaultPassword = 'Student@123') {
  if (typeof csvText !== 'string' || !csvText.trim()) {
    return { error: 'Provide non-empty CSV content.' };
  }
  const matrix = parseCsvText(csvText);
  if (matrix.length < 2) {
    return { error: 'CSV must include a header row and at least one student row.' };
  }
  if (matrix.length - 1 > MAX_IMPORT_ROWS) {
    return { error: `A single import batch cannot exceed ${MAX_IMPORT_ROWS} rows.` };
  }

  const headers = matrix[0].map(normalizeHeader);
  const missingColumns = REQUIRED_COLUMNS.filter(col => !headers.includes(col));
  if (missingColumns.length > 0) {
    return { error: `Missing required CSV columns: ${missingColumns.join(', ')}.` };
  }

  const deptByCode = new Map(
    departments.map(d => [String(d.code || '').trim().toUpperCase(), d])
  );
  const classLookup = new Map(
    classes.map(c => [
      `${Number(c.department_id)}:${Number(c.year_level)}:${String(c.section || '').trim().toUpperCase()}`,
      c
    ])
  );

  const seenEmails = new Set();
  const seenRolls = new Set();
  const validRows = [];
  const invalidRows = [];

  for (let idx = 1; idx < matrix.length; idx += 1) {
    const rawCells = matrix[idx];
    const record = {};
    headers.forEach((col, colIdx) => {
      record[col] = rawCells[colIdx] !== undefined ? String(rawCells[colIdx]).trim() : '';
    });

    const rowNumber = idx + 1;
    const errors = [];
    const name = record.name || '';
    const email = (record.email || '').toLowerCase();
    const rollNumber = record.roll_number || '';
    const departmentCode = (record.department_code || '').toUpperCase();
    const yearLevel = Number(record.year_level);
    const section = (record.section || '').toUpperCase();
    const phone = record.phone || '';
    const password = record.password || defaultPassword;

    if (!name || name.length > 150) errors.push('Invalid student name');
    if (!EMAIL_RE.test(email) || email.length > 190) errors.push('Invalid email address');
    if (!rollNumber || rollNumber.length > 40) errors.push('Invalid roll_number');
    if (!Number.isInteger(yearLevel) || yearLevel < 1 || yearLevel > 6) {
      errors.push('year_level must be 1–6');
    }
    if (!section || section.length > 10) errors.push('Invalid section');
    if (!password || password.length < 8 || password.length > 100) {
      errors.push('password must be 8–100 characters');
    }

    const dept = deptByCode.get(departmentCode);
    if (!dept) {
      errors.push(`Unknown department_code "${departmentCode}"`);
    }

    let matchedClass = null;
    if (dept && Number.isInteger(yearLevel) && section) {
      matchedClass = classLookup.get(`${Number(dept.id)}:${yearLevel}:${section}`) || null;
      if (!matchedClass) {
        errors.push(`No class found for ${departmentCode} Year ${yearLevel} ${section}`);
      }
    }

    if (email && seenEmails.has(email)) errors.push('Duplicate email in CSV');
    if (rollNumber && seenRolls.has(rollNumber.toLowerCase())) errors.push('Duplicate roll_number in CSV');

    if (email) seenEmails.add(email);
    if (rollNumber) seenRolls.add(rollNumber.toLowerCase());

    if (errors.length > 0) {
      invalidRows.push({
        rowNumber,
        rollNumber,
        email,
        name,
        errors
      });
    } else {
      validRows.push({
        rowNumber,
        name,
        email,
        rollNumber,
        departmentId: Number(dept.id),
        departmentCode,
        classId: Number(matchedClass.id),
        yearLevel,
        section,
        phone: phone || null,
        password
      });
    }
  }

  return {
    value: {
      totalRows: matrix.length - 1,
      validCount: validRows.length,
      invalidCount: invalidRows.length,
      validRows,
      invalidRows
    }
  };
}

/**
 * Return a sample CSV template for downloading from the UI.
 */
function generateStudentCsvTemplate() {
  return [
    'name,email,roll_number,department_code,year_level,section,phone,password',
    'Kiran Reddy,kiran.student@college.edu,CSE2403,CSE,3,A,9876500003,Student@12345',
    'Meera Nair,meera.student@college.edu,CSE2404,CSE,3,A,9876500004,Student@12345'
  ].join('\n');
}

module.exports = {
  MAX_IMPORT_ROWS,
  REQUIRED_COLUMNS,
  parseCsvText,
  validateStudentImportCsv,
  generateStudentCsvTemplate
};
