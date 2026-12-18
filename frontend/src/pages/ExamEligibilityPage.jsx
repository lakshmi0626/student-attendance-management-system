import React, { useEffect, useState } from 'react';
import { Award, Download, Shield } from 'lucide-react';
import api from '../api';
import { PageHeader, StatusBadge, EmptyRow } from '../components/PageHeader';

export default function ExamEligibilityPage({ user }) {
  const isAdmin = user.role === 'ADMIN';
  const [data, setData] = useState({ summary: {}, records: [] });
  const [classes, setClasses] = useState([]);
  const [departments, setDepartments] = useState([]);
  const [filters, setFilters] = useState({ classId: '', departmentId: '', status: '' });
  const [overrideTarget, setOverrideTarget] = useState(null);
  const [overrideForm, setOverrideForm] = useState({ decision: 'CONDONED', reason: '' });
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [message, setMessage] = useState('');

  const loadEligibility = async (nextFilters = filters) => {
    setLoading(true);
    setError('');
    try {
      const endpoint = isAdmin ? '/admin/exam-eligibility' : '/student/exam-eligibility';
      const params = isAdmin
        ? Object.fromEntries(Object.entries(nextFilters).filter(([, v]) => v !== ''))
        : {};
      const res = await api.get(endpoint, { params });
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load exam eligibility data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadEligibility();
    if (isAdmin) {
      Promise.all([api.get('/admin/classes'), api.get('/admin/departments')])
        .then(([cRes, dRes]) => {
          setClasses(cRes.data || []);
          setDepartments(dRes.data || []);
        })
        .catch(() => {});
    }
  }, [user.role]);

  const handleSaveOverride = async e => {
    e.preventDefault();
    if (!overrideTarget) return;
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.post('/admin/exam-eligibility/override', {
        student_id: overrideTarget.studentId,
        subject_id: overrideTarget.subjectId,
        academic_year: overrideTarget.academicYear || '2026-2027',
        decision: overrideForm.decision,
        reason: overrideForm.reason
      });
      setMessage(res.data.message);
      setOverrideTarget(null);
      setOverrideForm({ decision: 'CONDONED', reason: '' });
      await loadEligibility();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not save condonation decision.');
    } finally {
      setBusy(false);
    }
  };

  const exportCsv = () => {
    const headers = [
      'rollNumber',
      'studentName',
      'className',
      'subjectCode',
      'subjectName',
      'present',
      'conducted',
      'percentage',
      'effectiveStatus',
      'hallTicketAllowed'
    ];
    const lines = [
      headers.join(','),
      ...data.records.map(r => headers.map(k => `"${String(r[k] ?? '').replaceAll('"', '""')}"`).join(','))
    ];
    const blob = new Blob([lines.join('\n')], { type: 'text/csv;charset=utf-8' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = 'exam-eligibility-report.csv';
    a.click();
    URL.revokeObjectURL(a.href);
  };

  const summary = data.summary || {};

  return (
    <>
      <PageHeader
        eyebrow="EXAMINATION COMPLIANCE"
        title="Exam Eligibility & Condonation"
        desc={
          isAdmin
            ? 'Evaluate hall-ticket readiness (≥75% eligible, 65–74.9% condonation, <65% detained) and record approved overrides.'
            : 'Check your subject-wise exam hall-ticket eligibility and attendance targets.'
        }
        action={
          isAdmin && (
            <button type="button" className="secondary" onClick={exportCsv}>
              <Download size={15} /> Export Eligibility CSV
            </button>
          )
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Hall-ticket cleared</span>
          <strong>{summary.hallTicketAllowed ?? 0}</strong>
          <small>Of {summary.total ?? 0} subject records</small>
        </div>
        <div className="stat-card">
          <span>Eligible (≥75%)</span>
          <strong>{summary.eligible ?? 0}</strong>
          <small>Standard threshold met</small>
        </div>
        <div className="stat-card">
          <span>Condonation</span>
          <strong>{(summary.condonationRequired ?? 0) + (summary.condoned ?? 0)}</strong>
          <small>{summary.condoned ?? 0} approved condoned</small>
        </div>
        <div className="stat-card">
          <span>Detained (&lt;65%)</span>
          <strong>{summary.detained ?? 0}</strong>
          <small>Not cleared for examination</small>
        </div>
      </div>

      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {isAdmin && (
        <div className="panel">
          <div className="form-grid">
            <label>
              Department
              <select
                value={filters.departmentId}
                onChange={e => setFilters(p => ({ ...p, departmentId: e.target.value }))}
              >
                <option value="">All departments</option>
                {departments.map(d => (
                  <option key={d.id} value={d.id}>{d.name}</option>
                ))}
              </select>
            </label>
            <label>
              Class
              <select
                value={filters.classId}
                onChange={e => setFilters(p => ({ ...p, classId: e.target.value }))}
              >
                <option value="">All classes</option>
                {classes.map(c => (
                  <option key={c.id} value={c.id}>Year {c.year_level} · {c.section}</option>
                ))}
              </select>
            </label>
            <label>
              Effective status
              <select
                value={filters.status}
                onChange={e => setFilters(p => ({ ...p, status: e.target.value }))}
              >
                <option value="">All statuses</option>
                <option value="ELIGIBLE">Eligible</option>
                <option value="CONDONATION_REQUIRED">Condonation required</option>
                <option value="CONDONED">Condoned</option>
                <option value="PROVISIONAL">Provisional</option>
                <option value="DETAINED">Detained</option>
              </select>
            </label>
            <div className="full">
              <button type="button" className="primary" onClick={() => loadEligibility(filters)}>
                Apply Filters
              </button>
            </div>
          </div>
        </div>
      )}

      {overrideTarget && isAdmin && (
        <div className="panel form-panel">
          <h3>
            <Shield size={17} /> Record Eligibility Decision — {overrideTarget.studentName} ({overrideTarget.subjectName})
          </h3>
          <form className="form-grid" onSubmit={handleSaveOverride}>
            <label>
              Decision
              <select
                value={overrideForm.decision}
                onChange={e => setOverrideForm(p => ({ ...p, decision: e.target.value }))}
              >
                <option value="CONDONED">Condoned (Medical / Official)</option>
                <option value="PROVISIONAL">Provisional Clearance</option>
                <option value="DETAINED">Detained</option>
              </select>
            </label>
            <label className="full">
              Approval / Detention reason
              <textarea
                rows="2"
                minLength="8"
                maxLength="500"
                required
                value={overrideForm.reason}
                onChange={e => setOverrideForm(p => ({ ...p, reason: e.target.value }))}
                placeholder="Document medical certificate, fee receipt, or academic committee decision."
              />
            </label>
            <div className="review-actions full">
              <button className="primary" disabled={busy}>
                {busy ? 'Saving…' : 'Save Decision'}
              </button>
              <button type="button" className="secondary" onClick={() => setOverrideTarget(null)}>
                Cancel
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="panel">
        <div className="panel-head">
          <h3>
            <Award size={16} /> Subject-wise Hall-Ticket Status
          </h3>
          <span className="pill">{data.records.length} record(s)</span>
        </div>

        {loading ? (
          <div className="loading">Evaluating exam eligibility…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  {isAdmin && <th>Roll No.</th>}
                  {isAdmin && <th>Student</th>}
                  {isAdmin && <th>Class</th>}
                  <th>Subject</th>
                  <th>Attended</th>
                  <th>Percentage</th>
                  <th>Status</th>
                  <th>Sessions to 75%</th>
                  <th>Hall Ticket</th>
                  {isAdmin && <th>Override</th>}
                </tr>
              </thead>
              <tbody>
                {data.records.map(row => (
                  <tr key={`${row.studentId}-${row.subjectId}`}>
                    {isAdmin && <td>{row.rollNumber}</td>}
                    {isAdmin && <td>{row.studentName}</td>}
                    {isAdmin && <td>{row.className}</td>}
                    <td>{row.subjectCode ? `${row.subjectCode} · ` : ''}{row.subjectName}</td>
                    <td>{row.present}/{row.conducted}</td>
                    <td><b>{row.percentage}%</b></td>
                    <td>
                      <StatusBadge value={row.effectiveStatus} />
                      {row.overrideReason && <div className="muted">{row.overrideReason}</div>}
                    </td>
                    <td>{row.sessionsToEligible}</td>
                    <td>{row.hallTicketAllowed ? 'Cleared' : 'Blocked'}</td>
                    {isAdmin && (
                      <td>
                        <button
                          type="button"
                          className="text-btn"
                          onClick={() => {
                            setOverrideTarget(row);
                            setOverrideForm({
                              decision: row.overrideDecision || 'CONDONED',
                              reason: row.overrideReason || ''
                            });
                          }}
                        >
                          Decide
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
                {!data.records.length && (
                  <EmptyRow colSpan={isAdmin ? 10 : 6} text="No attendance records found for exam eligibility evaluation." />
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
