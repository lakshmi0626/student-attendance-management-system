import React, { useState } from 'react';
import { Download, Upload } from 'lucide-react';
import api from '../api';
import { PageHeader, EmptyRow } from '../components/PageHeader';

const SAMPLE_CSV = `name,email,roll_number,department_code,year_level,section,phone,password
Kiran Reddy,kiran.student@college.edu,CSE2403,CSE,3,A,9876500003,Student@12345
Meera Nair,meera.student@college.edu,CSE2404,CSE,3,A,9876500004,Student@12345`;

export default function BulkImportPage() {
  const [csvText, setCsvText] = useState(SAMPLE_CSV);
  const [defaultPassword, setDefaultPassword] = useState('Student@12345');
  const [preview, setPreview] = useState(null);
  const [result, setResult] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  const handleFileUpload = async e => {
    const file = e.target.files?.[0];
    if (!file) return;
    const text = await file.text();
    setCsvText(text);
    setPreview(null);
    setResult(null);
    setError('');
  };

  const downloadTemplate = async () => {
    try {
      const res = await api.get('/admin/students/bulk-template', { responseType: 'blob' });
      const url = URL.createObjectURL(res.data);
      const a = document.createElement('a');
      a.href = url;
      a.download = 'student-import-template.csv';
      a.click();
      URL.revokeObjectURL(url);
    } catch {
      setError('Unable to download template.');
    }
  };

  const runValidation = async () => {
    setBusy(true);
    setError('');
    setResult(null);
    try {
      const res = await api.post('/admin/students/bulk-import', {
        csvText,
        defaultPassword,
        dryRun: true
      });
      setPreview(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'CSV validation failed.');
    } finally {
      setBusy(false);
    }
  };

  const commitImport = async () => {
    setBusy(true);
    setError('');
    try {
      const res = await api.post('/admin/students/bulk-import', {
        csvText,
        defaultPassword,
        dryRun: false
      });
      setResult(res.data);
      setPreview(null);
    } catch (err) {
      setError(err.response?.data?.message || 'Bulk import failed.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <PageHeader
        eyebrow="ENROLLMENT AUTOMATION"
        title="Bulk Student CSV Import"
        desc="Validate and enroll batches of students with automatic department and class matching."
        action={
          <button type="button" className="secondary" onClick={downloadTemplate}>
            <Download size={15} /> Download CSV Template
          </button>
        }
      />

      <div className="panel form-panel">
        <h3>
          <Upload size={17} /> Upload or Paste Student CSV
        </h3>
        <p className="muted">
          Required columns: <code>name, email, roll_number, department_code, year_level, section</code>. Optional: <code>phone, password</code>.
        </p>

        <div className="form-grid">
          <label>
            Upload CSV file
            <input type="file" accept=".csv,text/csv" onChange={handleFileUpload} />
          </label>
          <label>
            Fallback password (when omitted in CSV)
            <input
              type="text"
              minLength="8"
              maxLength="100"
              value={defaultPassword}
              onChange={e => setDefaultPassword(e.target.value)}
            />
          </label>
          <label className="full">
            CSV contents
            <textarea
              rows="7"
              value={csvText}
              onChange={e => {
                setCsvText(e.target.value);
                setPreview(null);
              }}
              placeholder="Paste CSV rows here…"
            />
          </label>
          <div className="review-actions full">
            <button type="button" className="secondary" disabled={busy || !csvText.trim()} onClick={runValidation}>
              {busy ? 'Validating…' : '1. Validate CSV (Dry Run)'}
            </button>
            <button
              type="button"
              className="primary"
              disabled={busy || !preview || preview.validCount === 0}
              onClick={commitImport}
            >
              {busy ? 'Importing…' : `2. Import ${preview?.validCount || 0} Valid Student(s)`}
            </button>
          </div>
        </div>

        {error && <p className="error" role="alert">{error}</p>}
        {result && (
          <p className="success" role="status">
            {result.message}
            {result.skippedExisting?.length > 0 && ` (${result.skippedExisting.length} existing record(s) skipped)`}
          </p>
        )}
      </div>

      {preview && (
        <>
          <div className="stat-grid">
            <div className="stat-card">
              <span>Total CSV rows</span>
              <strong>{preview.totalRows}</strong>
              <small>Parsed from input</small>
            </div>
            <div className="stat-card">
              <span>Ready to import</span>
              <strong>{preview.validCount}</strong>
              <small>Passed schema & class checks</small>
            </div>
            <div className="stat-card">
              <span>Rows with errors</span>
              <strong>{preview.invalidCount}</strong>
              <small>Fix before importing</small>
            </div>
          </div>

          {preview.invalidRows?.length > 0 && (
            <div className="panel">
              <h3>Validation Errors</h3>
              <div className="table-wrap">
                <table>
                  <thead>
                    <tr>
                      <th>Row #</th>
                      <th>Roll Number</th>
                      <th>Name</th>
                      <th>Email</th>
                      <th>Issues</th>
                    </tr>
                  </thead>
                  <tbody>
                    {preview.invalidRows.map(errRow => (
                      <tr key={errRow.rowNumber}>
                        <td>{errRow.rowNumber}</td>
                        <td>{errRow.rollNumber || '—'}</td>
                        <td>{errRow.name || '—'}</td>
                        <td>{errRow.email || '—'}</td>
                        <td className="error">{errRow.errors.join('; ')}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          <div className="panel">
            <h3>Valid Rows Preview</h3>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Row #</th>
                    <th>Roll Number</th>
                    <th>Name</th>
                    <th>Email</th>
                    <th>Department</th>
                    <th>Class</th>
                  </tr>
                </thead>
                <tbody>
                  {preview.validRows.map(row => (
                    <tr key={row.rowNumber}>
                      <td>{row.rowNumber}</td>
                      <td>{row.rollNumber}</td>
                      <td>{row.name}</td>
                      <td>{row.email}</td>
                      <td>{row.departmentCode}</td>
                      <td>Year {row.yearLevel} · {row.section}</td>
                    </tr>
                  ))}
                  {!preview.validRows.length && (
                    <EmptyRow colSpan="6" text="No valid student rows found." />
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {result?.skippedExisting?.length > 0 && (
        <div className="panel">
          <h3>Skipped Existing Accounts</h3>
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Row #</th>
                  <th>Roll Number</th>
                  <th>Email</th>
                  <th>Reason</th>
                </tr>
              </thead>
              <tbody>
                {result.skippedExisting.map(item => (
                  <tr key={item.rowNumber}>
                    <td>{item.rowNumber}</td>
                    <td>{item.rollNumber}</td>
                    <td>{item.email}</td>
                    <td>{item.reason}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </>
  );
}
