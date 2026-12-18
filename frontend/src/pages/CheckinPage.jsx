import React, { useEffect, useState } from 'react';
import { CheckCircle2, Clock, Copy, KeyRound, Lock, RefreshCw } from 'lucide-react';
import api from '../api';
import { PageHeader, StatusBadge, EmptyRow } from '../components/PageHeader';

const todayDate = () => new Date().toISOString().slice(0, 10);

export default function CheckinPage({ user }) {
  const isFaculty = user.role === 'FACULTY';

  // Faculty state
  const [assignments, setAssignments] = useState([]);
  const [tokens, setTokens] = useState([]);
  const [selectedAssignment, setSelectedAssignment] = useState('');
  const [form, setForm] = useState({
    session_date: todayDate(),
    period_label: 'Regular',
    duration_minutes: '15',
    grace_minutes: '10',
    note: ''
  });

  // Student state
  const [codeInput, setCodeInput] = useState('');
  const [history, setHistory] = useState([]);

  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const loadFacultyData = async () => {
    setLoading(true);
    try {
      const [aRes, tRes] = await Promise.all([
        api.get('/faculty/assignments'),
        api.get('/faculty/checkin-tokens')
      ]);
      setAssignments(aRes.data || []);
      setTokens(tRes.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load check-in sessions.');
    } finally {
      setLoading(false);
    }
  };

  const loadStudentHistory = async () => {
    setLoading(true);
    try {
      const res = await api.get('/student/checkin-history');
      setHistory(res.data || []);
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to load check-in history.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isFaculty) loadFacultyData();
    else loadStudentHistory();
  }, [isFaculty]);

  const handleCreateToken = async e => {
    e.preventDefault();
    const chosen = assignments.find(a => String(a.id) === String(selectedAssignment));
    if (!chosen) {
      setError('Select a class and subject assignment first.');
      return;
    }

    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.post('/faculty/checkin-tokens', {
        class_id: chosen.class_id,
        subject_id: chosen.subject_id,
        session_date: form.session_date,
        period_label: form.period_label,
        duration_minutes: Number(form.duration_minutes),
        grace_minutes: Number(form.grace_minutes),
        note: form.note
      });
      setMessage(res.data.message);
      await loadFacultyData();
    } catch (err) {
      setError(err.response?.data?.message || 'Could not generate check-in code.');
    } finally {
      setBusy(false);
    }
  };

  const handleCloseToken = async id => {
    setBusy(true);
    setError('');
    try {
      await api.patch(`/faculty/checkin-tokens/${id}/close`);
      setMessage('Check-in window closed.');
      await loadFacultyData();
    } catch (err) {
      setError(err.response?.data?.message || 'Unable to close check-in session.');
    } finally {
      setBusy(false);
    }
  };

  const copyCode = code => {
    if (navigator.clipboard) {
      navigator.clipboard.writeText(code).catch(() => {});
      setMessage(`Copied code ${code} to clipboard.`);
    }
  };

  const handleStudentSubmit = async e => {
    e.preventDefault();
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const res = await api.post('/student/checkin', { token_code: codeInput.trim().toUpperCase() });
      setMessage(res.data.message);
      setCodeInput('');
      await loadStudentHistory();
    } catch (err) {
      setError(err.response?.data?.message || 'Check-in failed.');
    } finally {
      setBusy(false);
    }
  };

  if (!isFaculty) {
    return (
      <>
        <PageHeader
          eyebrow="SELF-SERVICE ATTENDANCE"
          title="Live Class Check-In"
          desc="Enter the timed session code shared by your faculty member to mark your attendance."
        />

        <div className="panel form-panel">
          <h3>
            <KeyRound size={17} /> Enter Session Check-In Code
          </h3>
          <form className="form-grid" onSubmit={handleStudentSubmit}>
            <label className="full">
              Session code (e.g. K7M9P2)
              <input
                value={codeInput}
                onChange={e => setCodeInput(e.target.value.toUpperCase())}
                minLength="4"
                maxLength="12"
                placeholder="Enter 6-character code"
                className="checkin-code-input"
                required
              />
            </label>
            <div className="full">
              <button className="primary" disabled={busy || codeInput.trim().length < 4}>
                <CheckCircle2 size={15} /> {busy ? 'Checking in…' : 'Submit Attendance Code'}
              </button>
            </div>
          </form>
          {message && <p className="success" role="status">{message}</p>}
          {error && <p className="error" role="alert">{error}</p>}
        </div>

        <div className="panel">
          <div className="panel-head">
            <h3>Recent Recorded Sessions</h3>
            <button type="button" className="secondary" onClick={loadStudentHistory}>
              <RefreshCw size={14} /> Refresh
            </button>
          </div>
          {loading ? (
            <div className="loading">Loading recent check-ins…</div>
          ) : (
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date</th>
                    <th>Subject</th>
                    <th>Period</th>
                    <th>Status</th>
                    <th>Updated</th>
                  </tr>
                </thead>
                <tbody>
                  {history.map(item => (
                    <tr key={item.id}>
                      <td>{item.session_date}</td>
                      <td>{item.subject_code ? `${item.subject_code} · ` : ''}{item.subject_name}</td>
                      <td>{item.period_label}</td>
                      <td><StatusBadge value={item.status} /></td>
                      <td>{item.updated_at}</td>
                    </tr>
                  ))}
                  {!history.length && (
                    <EmptyRow colSpan="5" text="No recent attendance check-ins recorded." />
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </>
    );
  }

  const activeTokens = tokens.filter(t => t.status === 'ACTIVE');

  return (
    <>
      <PageHeader
        eyebrow="LIVE CLASSROOM"
        title="Timed Check-In Codes"
        desc="Generate a short-lived code for students to mark themselves Present (or Late after the grace window)."
        action={
          <button type="button" className="secondary" onClick={loadFacultyData}>
            <RefreshCw size={15} /> Refresh Counts
          </button>
        }
      />

      <div className="stat-grid">
        <div className="stat-card">
          <span>Active windows</span>
          <strong>{activeTokens.length}</strong>
          <small>Currently accepting check-ins</small>
        </div>
        <div className="stat-card">
          <span>Total sessions created</span>
          <strong>{tokens.length}</strong>
          <small>Recent check-in windows</small>
        </div>
      </div>

      {message && <p className="success" role="status">{message}</p>}
      {error && <p className="error" role="alert">{error}</p>}

      {activeTokens.length > 0 && (
        <div className="panel">
          <h3>
            <Clock size={16} /> Active Check-In Sessions
          </h3>
          <div className="timetable-today-strip">
            {activeTokens.map(tok => (
              <div className="checkin-live-card" key={tok.id}>
                <div className="panel-head">
                  <span className="pill">{tok.className}</span>
                  <StatusBadge value={tok.status} />
                </div>
                <div className="checkin-big-code">{tok.tokenCode}</div>
                <p><b>{tok.subjectName}</b> · {tok.periodLabel}</p>
                <p className="muted">
                  Checked in: <b>{tok.checkedInCount} / {tok.classStrength}</b> · Expires {tok.expiresAt}
                </p>
                <div className="inline-actions">
                  <button type="button" className="secondary" onClick={() => copyCode(tok.tokenCode)}>
                    <Copy size={14} /> Copy Code
                  </button>
                  <button type="button" className="secondary" disabled={busy} onClick={() => handleCloseToken(tok.id)}>
                    <Lock size={14} /> Close Now
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      <div className="panel form-panel">
        <h3>Open New Timed Check-In Window</h3>
        <form className="form-grid" onSubmit={handleCreateToken}>
          <label>
            Assigned class & subject
            <select
              value={selectedAssignment}
              onChange={e => setSelectedAssignment(e.target.value)}
              required
            >
              <option value="">Choose assignment…</option>
              {assignments.map(a => (
                <option key={a.id} value={a.id}>
                  Year {a.year_level} · {a.section} — {a.subject_name}
                </option>
              ))}
            </select>
          </label>
          <label>
            Session date
            <input
              type="date"
              value={form.session_date}
              onChange={e => setForm(p => ({ ...p, session_date: e.target.value }))}
              required
            />
          </label>
          <label>
            Period label
            <input
              value={form.period_label}
              maxLength="30"
              onChange={e => setForm(p => ({ ...p, period_label: e.target.value }))}
              required
            />
          </label>
          <label>
            Window duration (minutes)
            <input
              type="number"
              min="2"
              max="120"
              value={form.duration_minutes}
              onChange={e => setForm(p => ({ ...p, duration_minutes: e.target.value }))}
              required
            />
          </label>
          <label>
            On-time grace window (minutes)
            <input
              type="number"
              min="0"
              max={form.duration_minutes || 120}
              value={form.grace_minutes}
              onChange={e => setForm(p => ({ ...p, grace_minutes: e.target.value }))}
              required
            />
          </label>
          <label>
            Room / note (optional)
            <input
              value={form.note}
              maxLength="200"
              placeholder="e.g. Lab 3 morning batch"
              onChange={e => setForm(p => ({ ...p, note: e.target.value }))}
            />
          </label>
          <div className="full">
            <button className="primary" disabled={busy}>
              {busy ? 'Generating…' : 'Generate Check-In Code'}
            </button>
          </div>
        </form>
      </div>

      <div className="panel">
        <h3>Recent Check-In History</h3>
        {loading ? (
          <div className="loading">Loading check-in history…</div>
        ) : (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Code</th>
                  <th>Subject</th>
                  <th>Class</th>
                  <th>Date</th>
                  <th>Check-ins</th>
                  <th>Expires</th>
                  <th>Status</th>
                </tr>
              </thead>
              <tbody>
                {tokens.map(tok => (
                  <tr key={tok.id}>
                    <td><code>{tok.tokenCode}</code></td>
                    <td>{tok.subjectName}</td>
                    <td>{tok.className}</td>
                    <td>{tok.sessionDate} ({tok.periodLabel})</td>
                    <td>{tok.checkedInCount} / {tok.classStrength}</td>
                    <td>{tok.expiresAt}</td>
                    <td><StatusBadge value={tok.status} /></td>
                  </tr>
                ))}
                {!tokens.length && (
                  <EmptyRow colSpan="7" text="No check-in sessions generated yet." />
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </>
  );
}
